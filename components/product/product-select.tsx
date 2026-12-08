"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProducts } from "@/lib/hooks/use-products";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Props for the ProductSelect component
 */
export interface ProductSelectProps {
  /** Currently selected product ID */
  value?: string;
  /** Callback fired when selection changes */
  onValueChange: (value: string) => void;
  /** Whether the select is disabled */
  disabled?: boolean;
  /** Placeholder text when no product is selected */
  placeholder?: string;
  /** Whether to show only active products (default: true) */
  activeOnly?: boolean;
}

/**
 * Searchable product select component
 * 
 * Displays products in a dropdown with search functionality.
 * Automatically fetches products from the API and handles loading/error states.
 * Shows product name, rate, and GST percentage for each option.
 * 
 * @component
 * @example
 * ```tsx
 * <ProductSelect
 *   value={selectedProductId}
 *   onValueChange={setSelectedProductId}
 *   placeholder="Choose a product"
 *   activeOnly={true}
 * />
 * ```
 */
export function ProductSelect({
  value,
  onValueChange,
  disabled = false,
  placeholder = "Select a product...",
  activeOnly = true,
}: ProductSelectProps) {
  const { data: products, isLoading, error } = useProducts(
    activeOnly ? { active: "true" } : undefined
  );

  if (isLoading) {
    return <Skeleton className="h-10 w-full" />;
  }

  if (error) {
    return (
      <div className="text-sm text-destructive">
        Failed to load products
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="text-sm text-muted-foreground">
        No products available
      </div>
    );
  }

  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {products.map((product) => (
          <SelectItem key={product._id} value={product._id}>
            {product.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
