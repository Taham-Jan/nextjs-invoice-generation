import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Invoice, CreateInvoiceInput } from "@/types/invoice";
import { GetInvoicesResponse, CreateInvoiceResponse, GetInvoiceResponse } from "@/types/api";

/**
 * Query key factory for invoices
 */
export const invoiceKeys = {
  all: ["invoices"] as const,
  lists: () => [...invoiceKeys.all, "list"] as const,
  list: (filters?: { page?: number; limit?: number; companyId?: string }) =>
    [...invoiceKeys.lists(), filters] as const,
  details: () => [...invoiceKeys.all, "detail"] as const,
  detail: (id: string) => [...invoiceKeys.details(), id] as const,
};

/**
 * Fetch all invoices with optional pagination and filtering
 */
async function fetchInvoices(params?: {
  page?: number;
  limit?: number;
  companyId?: string;
}): Promise<GetInvoicesResponse> {
  const searchParams = new URLSearchParams();

  if (params?.page !== undefined) {
    searchParams.append("page", String(params.page));
  }
  if (params?.limit !== undefined) {
    searchParams.append("limit", String(params.limit));
  }
  if (params?.companyId) {
    searchParams.append("companyId", params.companyId);
  }

  const url = `/api/invoices${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
  const response = await fetch(url);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || error.message || "Failed to fetch invoices");
  }

  const result = await response.json();

  // Handle the new API response format with success wrapper
  if (result.success && result.data) {
    return result.data;
  }

  // Fallback for old format (shouldn't happen now)
  return result;
}

/**
 * Fetch a single invoice by ID
 */
async function fetchInvoice(id: string): Promise<Invoice> {
  const response = await fetch(`/api/invoices/${id}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || error.message || "Failed to fetch invoice");
  }

  const result = await response.json();

  // Handle the new API response format with success wrapper
  if (result.success && result.data) {
    return result.data.invoice;
  }

  // Fallback for old format
  return result.invoice;
}

/**
 * Create a new invoice
 */
async function createInvoice(input: CreateInvoiceInput): Promise<Invoice> {
  const response = await fetch("/api/invoices", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || error.message || "Failed to create invoice");
  }

  const result = await response.json();

  // Handle the new API response format with success wrapper
  if (result.success && result.data) {
    return result.data.invoice;
  }

  // Fallback for old format
  return result.invoice;
}

/**
 * Download invoice document
 */
async function downloadInvoice(
  id: string,
  format: "pdf" | "docx"
): Promise<{ blob: Blob; filename: string }> {
  const response = await fetch(`/api/invoices/${id}/download?format=${format}`);

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || "Failed to download invoice");
  }

  const filename =
    response.headers.get("content-disposition")?.match(/filename="?([^";]+)"?/i)?.[1] ??
    `invoice-${id}.pdf`;

  return { blob: await response.blob(), filename };
}

/**
 * Hook to fetch all invoices with optional pagination and filtering
 */
export function useInvoices(params?: { page?: number; limit?: number; companyId?: string }) {
  return useQuery({
    queryKey: invoiceKeys.list(params),
    queryFn: () => fetchInvoices(params),
  });
}

/**
 * Hook to fetch a single invoice by ID
 */
export function useInvoice(id: string) {
  return useQuery({
    queryKey: invoiceKeys.detail(id),
    queryFn: () => fetchInvoice(id),
    enabled: !!id,
  });
}

/**
 * Hook to create a new invoice with optimistic updates
 */
export function useCreateInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createInvoice,
    onMutate: async (newInvoice) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: invoiceKeys.lists() });

      // Snapshot the previous value
      const previousInvoices = queryClient.getQueryData(invoiceKeys.list());

      // Optimistically update to the new value
      queryClient.setQueryData(invoiceKeys.list(), (old: GetInvoicesResponse | undefined) => {
        if (!old) return old;

        // Create optimistic invoice with temporary data
        const optimisticInvoice: Invoice = {
          _id: "temp-" + Date.now(),
          invoiceNumber: 0, // Will be set by server
          invoiceDate: newInvoice.invoiceDate,
          company: newInvoice.companyId,
          companySnapshot: {
            name: "",
            address: "",
            salesTaxRegistrationNo: "",
            ntn: "",
          },
          lineItems: [],
          subtotal: 0,
          totalSalesTax: 0,
          grandTotal: 0,
          grandTotalInWords: "",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        return {
          ...old,
          invoices: [optimisticInvoice, ...old.invoices],
          total: old.total + 1,
        };
      });

      return { previousInvoices };
    },
    onError: (err, newInvoice, context) => {
      // Rollback on error
      if (context?.previousInvoices) {
        queryClient.setQueryData(invoiceKeys.list(), context.previousInvoices);
      }
    },
    onSettled: () => {
      // Refetch after error or success
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() });
    },
  });
}

/**
 * Hook to download an invoice document
 */
export function useDownloadInvoice() {
  return useMutation({
    mutationFn: async ({ id, format }: { id: string; format: "pdf" | "docx" }) => {
      const { blob, filename } = await downloadInvoice(id, format);

      // Create a download link and trigger download
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      return blob;
    },
  });
}
