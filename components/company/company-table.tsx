"use client";

import { Edit, Trash2 } from "lucide-react";
import { Company } from "@/types/company";
import {
  DataTable,
  DataTableColumn,
  DataTableAction,
} from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

export interface CompanyTableProps {
  companies: Company[];
  onEdit: (company: Company) => void;
  onDelete: (company: Company) => void;
}

/**
 * Company data table component
 * Displays companies in a sortable, filterable table with actions
 */
export function CompanyTable({
  companies,
  onEdit,
  onDelete,
}: CompanyTableProps) {
  const columns: DataTableColumn<Company>[] = [
    {
      key: "name",
      header: "Company Name",
      sortable: true,
      cell: (company) => (
        <div className="font-medium">{company.name}</div>
      ),
    },
    {
      key: "address",
      header: "Address",
      cell: (company) => (
        <div className="max-w-[300px] truncate text-muted-foreground">
          {company.address}
        </div>
      ),
    },
    {
      key: "salesTaxRegistrationNo",
      header: "Sales Tax Reg. No.",
      cell: (company) => (
        <div className="font-mono text-sm">
          {company.salesTaxRegistrationNo}
        </div>
      ),
    },
    {
      key: "ntn",
      header: "NTN",
      cell: (company) => (
        <div className="font-mono text-sm">{company.ntn}</div>
      ),
    },
    {
      key: "isActive",
      header: "Status",
      sortable: true,
      cell: (company) => (
        <Badge variant={company.isActive ? "default" : "secondary"}>
          {company.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      sortable: true,
      cell: (company) => (
        <div className="text-sm text-muted-foreground">
          {format(new Date(company.createdAt), "MMM d, yyyy")}
        </div>
      ),
    },
  ];

  const actions: DataTableAction<Company>[] = [
    {
      label: "Edit",
      onClick: onEdit,
      icon: <Edit className="h-4 w-4" />,
    },
    {
      label: "Delete",
      onClick: onDelete,
      icon: <Trash2 className="h-4 w-4" />,
      variant: "destructive",
    },
  ];

  return (
    <DataTable
      data={companies}
      columns={columns}
      actions={actions}
      searchKey="name"
      searchPlaceholder="Search companies..."
      emptyMessage="No companies found. Create one to get started."
    />
  );
}
