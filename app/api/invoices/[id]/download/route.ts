import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/db/connection";
import { findInvoiceById } from "@/lib/db/repositories/invoice-repository";
import { generateInvoiceDocx } from "@/lib/services/document-service";
import { convertInvoiceDocxToPdf } from "@/lib/services/pdf-conversion-service";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * GET /api/invoices/[id]/download
 * Generate and download invoice document as PDF
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();

    const { id } = await params;
    const invoice = await findInvoiceById(id);

    if (!invoice) {
      return NextResponse.json(
        { error: "Not found", message: `Invoice with id ${id} not found` },
        { status: 404 }
      );
    }

    const docx = await generateInvoiceDocx({
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate,
      companySnapshot: invoice.companySnapshot,
      lineItems: invoice.lineItems,
      subtotal: invoice.subtotal,
      totalSalesTax: invoice.totalSalesTax,
      grandTotal: invoice.grandTotal,
      grandTotalInWords: invoice.grandTotalInWords,
    });

    const format = _request.nextUrl.searchParams.get("format") ?? "pdf";
    if (format !== "pdf" && format !== "docx") {
      return NextResponse.json({ error: "Format must be pdf or docx" }, { status: 400 });
    }

    const baseFilename = `Invoice_${invoice.invoiceNumber}`;
    const file =
      format === "docx" ? docx : await convertInvoiceDocxToPdf(docx, `${baseFilename}.docx`);
    const filename = `${baseFilename}.${format}`;

    return new NextResponse(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type":
          format === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": file.length.toString(),
      },
    });
  } catch (error) {
    console.error("Error downloading invoice:", error);
    return NextResponse.json(
      {
        error: "Document generation failed",
        message: error instanceof Error ? error.message : "Failed to generate invoice document",
      },
      { status: error instanceof Error && error.message.includes("not configured") ? 503 : 500 }
    );
  }
}
