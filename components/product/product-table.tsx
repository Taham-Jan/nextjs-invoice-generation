"use client";

import { Edit, Trash2 } from "lucide-react";
import { Product } from "@/types/product";
import {
  DataTable,
  DataTableColumn,
  DataTableAction,
} from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

export interface ProductTableProps {
  products: Product[];
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

/**
 * Product data table component
 * Displays products in a sortable, filterable table with actions
 */
export function ProductTable({
  products,
  onEdit,
  onDelete,
}: ProductTableProps) {
  const columns: DataTableColumn<Product>[] = [
    {
      key: "name",
      header: "Product Name",
      sortable: true,
      cell: (product) => (
        <div className="font-medium">{product.name}</div>
      ),
    },
    {
      key: "description",
      header: "Description",
      cell: (product) => (
        <div className="max-w-[300px] truncate text-muted-foreground">
          {product.description || "—"}
        </div>
      ),
    },
    {
      key: "rate",
      header: "Rate",
      sortable: true,
      cell: (product) => (
        <div className="font-mono text-sm">
          {product.rate.toFixed(2)}
        </div>
      ),
    },
    {
      key: "gstPercent",
      header: "GST %",
      sortable: true,
      cell: (product) => (
        <div className="font-mono text-sm">
          {product.gstPercent}%
        </div>
      ),
    },
    {
      key: "isActive",
      header: "Status",
      sortable: true,
      cell: (product) => (
        <Badge variant={product.isActive ? "default" : "secondary"}>
          {product.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      sortable: true,
      cell: (product) => (
        <div className="text-sm text-muted-foreground">
          {format(new Date(product.createdAt), "MMM d, yyyy")}
        </div>
      ),
    },
  ];

  const actions: DataTableAction<Product>[] = [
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
      data={products}
      columns={columns}
      actions={actions}
      searchKey="name"
      searchPlaceholder="Search products..."
      emptyMessage="No products found. Create one to get started."
    />
  );
}
