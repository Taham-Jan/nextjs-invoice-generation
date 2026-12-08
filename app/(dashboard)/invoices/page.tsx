"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Plus } from "lucide-react";
import { DataTable, DataTableColumn, DataTableAction } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { useInvoices, useDownloadInvoice } from "@/lib/hooks/use-invoices";
import { useCompanies } from "@/lib/hooks/use-companies";
import { Invoice } from "@/types/invoice";
import { Company } from "@/types/company";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Invoice list page component
 * Displays all invoices in a data table with pagination, filtering, and sorting
 */
export default function InvoicesPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [companyFilter, setCompanyFilter] = useState<string>("all");

  // Fetch invoices with pagination and filtering
  const { data, isLoading, error } = useInvoices({
    page,
    limit,
    companyId: companyFilter === "all" ? undefined : companyFilter,
  });

  // Fetch companies for filter dropdown
  const { data: companiesData } = useCompanies({ active: "true" });

  // Download invoice mutation
  const downloadMutation = useDownloadInvoice();

  const handleDownload = async (invoice: Invoice, format: "pdf" | "docx" = "pdf") => {
    try {
      await downloadMutation.mutateAsync({ id: invoice._id, format });
      toast({
        title: "Success",
        description: `Invoice #${invoice.invoiceNumber} ${format.toUpperCase()} downloaded successfully`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to download invoice",
        variant: "destructive",
      });
    }
  };

  const handleRowClick = (invoice: Invoice) => {
    router.push(`/invoices/${invoice._id}`);
  };

  // Define table columns
  const columns: DataTableColumn<Invoice>[] = [
    {
      key: "invoiceNumber",
      header: "Invoice #",
      sortable: true,
      cell: (invoice) => <div className="font-medium">#{invoice.invoiceNumber}</div>,
    },
    {
      key: "invoiceDate",
      header: "Date",
      sortable: true,
      cell: (invoice) => {
        const date = new Date(invoice.invoiceDate);
        return date.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
      },
    },
    {
      key: "companySnapshot",
      header: "Company",
      sortable: true,
      cell: (invoice) => <div className="max-w-50 truncate">{invoice.companySnapshot.name}</div>,
    },
    {
      key: "grandTotal",
      header: "Total Amount",
      sortable: true,
      className: "text-right",
      cell: (invoice) => (
        <div className="font-medium">
          Rs.{" "}
          {invoice.grandTotal.toLocaleString("en-PK", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </div>
      ),
    },
    {
      key: "lineItems",
      header: "Items",
      cell: (invoice) => (
        <div className="text-muted-foreground">
          {invoice.lineItems.length} item{invoice.lineItems.length !== 1 ? "s" : ""}
        </div>
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      sortable: true,
      cell: (invoice) => {
        const date = new Date(invoice.createdAt);
        return date.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
      },
    },
  ];

  // Define row actions
  const actions: DataTableAction<Invoice>[] = [
    {
      label: "View Details",
      onClick: (invoice) => router.push(`/invoices/${invoice._id}`),
      icon: <FileText className="h-4 w-4" />,
    },
    {
      label: "Download PDF",
      onClick: handleDownload,
      icon: <Download className="h-4 w-4" />,
    },
    {
      label: "Download Word",
      onClick: (invoice) => handleDownload(invoice, "docx"),
      icon: <FileText className="h-4 w-4" />,
    },
  ];

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Invoices</h2>
          <p className="text-muted-foreground">Manage and view all your invoices</p>
        </div>
        <div className="rounded-lg border border-destructive bg-destructive/10 p-8 text-center">
          <p className="text-destructive">Failed to load invoices. Please try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Invoices</h2>
          <p className="text-muted-foreground">Manage and view all your invoices</p>
        </div>
        <Button onClick={() => router.push("/invoices/new")}>
          <Plus className="mr-2 h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="w-62.5">
          <Select
            value={companyFilter}
            onValueChange={(value) => {
              setCompanyFilter(value);
              setPage(1); // Reset to first page when filter changes
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Filter by company" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Companies</SelectItem>
              {companiesData?.map((company: Company) => (
                <SelectItem key={company._id} value={company._id}>
                  {company.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {companyFilter !== "all" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCompanyFilter("all");
              setPage(1);
            }}
          >
            Clear Filter
          </Button>
        )}
      </div>

      {/* Data Table */}
      {isLoading ? (
        <div className="rounded-lg border p-8 text-center">
          <p className="text-muted-foreground">Loading invoices...</p>
        </div>
      ) : (
        <DataTable
          data={data?.invoices || []}
          columns={columns}
          actions={actions}
          onRowClick={handleRowClick}
          pageSize={limit}
          emptyMessage="No invoices found. Create your first invoice to get started."
        />
      )}

      {/* Pagination info */}
      {data && data.total > 0 && (
        <div className="text-sm text-muted-foreground">
          Showing {data.invoices.length} of {data.total} invoice{data.total !== 1 ? "s" : ""}
        </div>
      )}
    </div>
  );
}
