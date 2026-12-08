"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ArrowLeft } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { InvoiceForm } from "@/components/invoice/invoice-form";
import { InvoicePreview } from "@/components/invoice/invoice-preview";
import { CreateInvoiceInput, Invoice } from "@/types/invoice";

/**
 * Invoice creation page
 * Allows users to create new invoices with preview and download
 */
export default function NewInvoicePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [previewData, setPreviewData] = useState<CreateInvoiceInput | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdInvoice, setCreatedInvoice] = useState<Invoice | null>(null);

  // Handle preview button click
  const handlePreview = (data: CreateInvoiceInput) => {
    setPreviewData(data);
    setIsPreviewOpen(true);
  };

  // Handle edit from preview
  const handleEdit = () => {
    setIsPreviewOpen(false);
  };

  // Handle confirm from preview
  const handleConfirm = async () => {
    if (!previewData) return;

    try {
      setIsSubmitting(true);

      // Call the API to create the invoice
      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(previewData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create invoice");
      }

      const result = await response.json();
      setCreatedInvoice(result.invoice);
      setIsPreviewOpen(false);

      // Show success toast
      toast({
        title: "Invoice created successfully",
        description: `Invoice #${result.invoice.invoiceNumber} has been created.`,
      });

      // Trigger download
      handleDownload(result.invoice._id);
    } catch (error) {
      console.error("Error creating invoice:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create invoice",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle invoice creation success (direct submission without preview)
  const handleSuccess = (invoice: Invoice) => {
    setCreatedInvoice(invoice);

    toast({
      title: "Invoice created successfully",
      description: `Invoice #${invoice.invoiceNumber} has been created.`,
    });

    // Trigger download
    handleDownload(invoice._id);
  };

  // Handle document download
  const handleDownload = async (invoiceId: string) => {
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/download`);

      if (!response.ok) {
        throw new Error("Failed to download invoice");
      }

      // Get the filename from the Content-Disposition header
      const contentDisposition = response.headers.get("Content-Disposition");
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : "invoice.docx";

      // Create a blob from the response
      const blob = await response.blob();

      // Create a download link and trigger it
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Download started",
        description: "Your invoice document is being downloaded.",
      });

      // Redirect to invoices list after a short delay
      setTimeout(() => {
        router.push("/invoices");
      }, 2000);
    } catch (error) {
      console.error("Error downloading invoice:", error);
      toast({
        title: "Download failed",
        description: "Failed to download the invoice document.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create Invoice</h1>
          <p className="text-muted-foreground">
            Generate a new invoice for your customer
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => router.push("/invoices")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Invoices
        </Button>
      </div>

      {/* Success Message */}
      {createdInvoice && (
        <Card className="border-green-500 bg-green-50 dark:bg-green-950">
          <CardHeader>
            <CardTitle className="text-green-700 dark:text-green-300">
              Invoice Created Successfully!
            </CardTitle>
            <CardDescription className="text-green-600 dark:text-green-400">
              Invoice #{createdInvoice.invoiceNumber} has been created and the document is being downloaded.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={() => handleDownload(createdInvoice._id)}
            >
              <Download className="h-4 w-4 mr-2" />
              Download Again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Invoice Form */}
      <InvoiceForm
        onSuccess={handleSuccess}
        onPreview={handlePreview}
      />

      {/* Invoice Preview Dialog */}
      {previewData && (
        <InvoicePreview
          data={previewData}
          open={isPreviewOpen}
          onOpenChange={setIsPreviewOpen}
          onConfirm={handleConfirm}
          onEdit={handleEdit}
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
}
