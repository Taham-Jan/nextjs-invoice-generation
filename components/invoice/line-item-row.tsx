"use client";

import { useMemo } from "react";
import { UseFormReturn } from "react-hook-form";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ProductSelect } from "@/components/product/product-select";
import { useProducts } from "@/lib/hooks/use-products";
import { calculateLineItem, formatCurrency } from "@/lib/services/calculation-service";
import { CreateInvoiceInput } from "@/types/invoice";
import { motion } from "framer-motion";
import { slideUp } from "@/lib/utils/animations";

/**
 * Props for the LineItemRow component
 */
export interface LineItemRowProps {
  /** Index of this line item in the form array */
  index: number;
  /** React Hook Form instance for the invoice form */
  form: UseFormReturn<CreateInvoiceInput>;
  /** Callback fired when the remove button is clicked */
  onRemove: () => void;
  /** Whether the remove button should be enabled */
  canRemove: boolean;
}

/**
 * Line item row component for invoice form
 * 
 * Displays a single line item with product selection, quantity input,
 * and automatically calculated values (excluding tax, sales tax, including tax).
 * Calculations update in real-time as the user changes product or quantity.
 * 
 * @component
 * @example
 * ```tsx
 * <LineItemRow
 *   index={0}
 *   form={form}
 *   onRemove={() => remove(0)}
 *   canRemove={fields.length > 1}
 * />
 * ```
 */
export function LineItemRow({
  index,
  form,
  onRemove,
  canRemove,
}: LineItemRowProps) {
  const { data: products } = useProducts({ active: "true" });
  
  // Watch the current line item values
  const productId = form.watch(`lineItems.${index}.productId`);
  const quantity = form.watch(`lineItems.${index}.quantity`);

  // Find the selected product
  const selectedProduct = useMemo(() => {
    if (!products || !productId) return null;
    return products.find((p) => p._id === productId);
  }, [products, productId]);

  // Calculate line item values
  const calculations = useMemo(() => {
    if (!selectedProduct || !quantity || quantity <= 0) {
      return {
        valueExcludingTax: 0,
        salesTax: 0,
        valueIncludingTax: 0,
      };
    }

    return calculateLineItem(
      quantity,
      selectedProduct.rate,
      selectedProduct.gstPercent
    );
  }, [selectedProduct, quantity]);

  return (
    <motion.div
      variants={slideUp}
      initial="hidden"
      animate="visible"
      exit="exit"
      layout
      className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 border rounded-lg bg-card"
    >
      {/* Serial Number */}
      <div className="md:col-span-1 flex items-center">
        <span className="text-sm font-medium text-muted-foreground">
          {index + 1}
        </span>
      </div>

      {/* Product Selection */}
      <div className="md:col-span-4">
        <FormField
          control={form.control}
          name={`lineItems.${index}.productId`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Product</FormLabel>
              <FormControl>
                <ProductSelect
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Select product..."
                  activeOnly={true}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Quantity */}
      <div className="md:col-span-2">
        <FormField
          control={form.control}
          name={`lineItems.${index}.quantity`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Quantity</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="0"
                  {...field}
                  onChange={(e) => {
                    const value = e.target.value;
                    field.onChange(value === "" ? "" : parseInt(value, 10));
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Rate (Read-only) */}
      <div className="md:col-span-2">
        <div className="space-y-2">
          <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
            Rate
          </label>
          <Input
            type="text"
            value={selectedProduct ? formatCurrency(selectedProduct.rate) : "0.00"}
            readOnly
            className="bg-muted"
          />
        </div>
      </div>

      {/* GST % (Read-only) */}
      <div className="md:col-span-1">
        <div className="space-y-2">
          <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
            GST %
          </label>
          <Input
            type="text"
            value={selectedProduct ? selectedProduct.gstPercent.toString() : "0"}
            readOnly
            className="bg-muted"
          />
        </div>
      </div>

      {/* Amount (Read-only) */}
      <div className="md:col-span-2">
        <div className="space-y-2">
          <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
            Amount
          </label>
          <Input
            type="text"
            value={formatCurrency(calculations.valueIncludingTax)}
            readOnly
            className="bg-muted font-medium"
          />
        </div>
      </div>

      {/* Remove Button */}
      {canRemove && (
        <div className="md:col-span-12 flex justify-end">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Remove
          </Button>
        </div>
      )}
    </motion.div>
  );
}
