const requestTimeoutMs = 110_000;

const getErrorMessage = async (response: Response) => {
  const body = await response.text();
  if (!body) return `PDF conversion failed with status ${response.status}`;

  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && "message" in parsed) {
      return String(parsed.message);
    }
  } catch {
    return body.slice(0, 500);
  }

  return `PDF conversion failed with status ${response.status}`;
};

const convertWithGotenberg = async (docx: Buffer, filename: string, baseUrl: string) => {
  const form = new FormData();
  form.append(
    "files",
    new Blob([new Uint8Array(docx)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    filename
  );

  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/forms/libreoffice/convert`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(requestTimeoutMs),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return Buffer.from(await response.arrayBuffer());
};

const convertWithCloudConvert = async (docx: Buffer, filename: string, apiKey: string) => {
  const signal = AbortSignal.timeout(requestTimeoutMs);
  const headers = { Authorization: `Bearer ${apiKey}` };
  const jobResponse = await fetch("https://api.cloudconvert.com/v2/jobs", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      tasks: {
        "upload-docx": { operation: "import/upload" },
        "convert-pdf": {
          operation: "convert",
          input: "upload-docx",
          input_format: "docx",
          output_format: "pdf",
          engine: "libreoffice",
        },
        "export-pdf": { operation: "export/url", input: "convert-pdf" },
      },
    }),
    signal,
  });

  if (!jobResponse.ok) throw new Error(await getErrorMessage(jobResponse));

  const jobPayload = (await jobResponse.json()) as {
    data?: {
      id?: string;
      tasks?: Array<{
        name?: string;
        result?: { form?: { url?: string; parameters?: Record<string, string> } };
      }>;
    };
  };
  const jobId = jobPayload.data?.id;
  const uploadTask = jobPayload.data?.tasks?.find((task) => task.name === "upload-docx");
  const uploadForm = uploadTask?.result?.form;
  if (!jobId || !uploadForm?.url) {
    throw new Error("CloudConvert did not return a valid document upload form");
  }

  const uploadBody = new FormData();
  for (const [key, value] of Object.entries(uploadForm.parameters ?? {})) {
    uploadBody.append(key, value);
  }
  uploadBody.append(
    "file",
    new Blob([new Uint8Array(docx)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    filename
  );

  const uploadResponse = await fetch(uploadForm.url, {
    method: "POST",
    body: uploadBody,
    signal,
  });
  if (!uploadResponse.ok) throw new Error("CloudConvert could not receive the invoice document");

  const completedResponse = await fetch(`https://sync.api.cloudconvert.com/v2/jobs/${jobId}`, {
    headers,
    signal,
  });
  if (!completedResponse.ok) throw new Error(await getErrorMessage(completedResponse));

  const completedPayload = (await completedResponse.json()) as {
    data?: {
      status?: string;
      tasks?: Array<{
        name?: string;
        message?: string;
        result?: { files?: Array<{ url?: string }> };
      }>;
    };
  };
  const completedJob = completedPayload.data;
  if (completedJob?.status !== "finished") {
    const failedTask = completedJob?.tasks?.find((task) => task.message);
    throw new Error(failedTask?.message || "CloudConvert could not convert the invoice document");
  }

  const downloadUrl = completedJob.tasks?.find((task) => task.name === "export-pdf")?.result
    ?.files?.[0]?.url;
  if (!downloadUrl) throw new Error("CloudConvert did not return a converted PDF");

  const pdfResponse = await fetch(downloadUrl, { signal });
  if (!pdfResponse.ok) throw new Error("Could not download the converted invoice PDF");
  return Buffer.from(await pdfResponse.arrayBuffer());
};

export const convertInvoiceDocxToPdf = async (docx: Buffer, filename: string) => {
  const converter = process.env.PDF_CONVERTER;
  const gotenbergUrl = process.env.GOTENBERG_URL;
  const cloudConvertKey = process.env.CLOUDCONVERT_API_KEY;

  if (converter === "gotenberg" || (!converter && gotenbergUrl)) {
    if (!gotenbergUrl) throw new Error("GOTENBERG_URL is required when PDF_CONVERTER=gotenberg");
    return convertWithGotenberg(docx, filename, gotenbergUrl);
  }

  if (converter === "cloudconvert" || (!converter && cloudConvertKey)) {
    if (!cloudConvertKey) {
      throw new Error("CLOUDCONVERT_API_KEY is required when PDF_CONVERTER=cloudconvert");
    }
    return convertWithCloudConvert(docx, filename, cloudConvertKey);
  }

  throw new Error(
    "PDF conversion is not configured. Set GOTENBERG_URL or CLOUDCONVERT_API_KEY, or download the Word file instead."
  );
};
