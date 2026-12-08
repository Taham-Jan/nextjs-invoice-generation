import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/db/connection";
import { findInvoiceById } from "@/lib/db/repositories/invoice-repository";
import { generateInvoicePdf } from "@/lib/services/document-service";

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

    const pdf = await generateInvoicePdf({
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate,
      companySnapshot: invoice.companySnapshot,
      lineItems: invoice.lineItems,
      subtotal: invoice.subtotal,
      totalSalesTax: invoice.totalSalesTax,
      grandTotal: invoice.grandTotal,
      grandTotalInWords: invoice.grandTotalInWords,
    });

    const filename = `Invoice_${invoice.invoiceNumber}.pdf`;

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": pdf.length.toString(),
      },
    });
  } catch (error) {
    console.error("Error downloading invoice:", error);
    return NextResponse.json(
      { error: "Internal server error", message: "Failed to download invoice" },
      { status: 500 }
    );
  }
}
