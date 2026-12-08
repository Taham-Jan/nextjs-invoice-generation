"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Product } from "@/types/product";
import {
  createProductSchema,
  CreateProductInput,
} from "@/lib/validations/product-schema";
import {
  useCreateProduct,
  useUpdateProduct,
} from "@/lib/hooks/use-products";
import { useToast } from "@/hooks/use-toast";

/**
 * Props for the ProductDialog component
 */
export interface ProductDialogProps {
  /** Product to edit (undefined for create mode) */
  product?: Product;
  /** Whether the dialog is open */
  open: boolean;
  /** Callback to control dialog open state */
  onOpenChange: (open: boolean) => void;
  /** Callback fired after successful create/update */
  onSuccess?: () => void;
}

/**
 * Product create/edit dialog component
 * 
 * Provides a modal form for creating new products or editing existing ones.
 * Automatically detects mode based on whether a product prop is provided.
 * Includes form validation, loading states, and error handling.
 * Tracks price history when product rate is updated.
 * 
 * @component
 * @example
 * ```tsx
 * // Create mode
 * <ProductDialog
 *   open={isOpen}
 *   onOpenChange={setIsOpen}
 *   onSuccess={() => toast({ title: 'Product created!' })}
 * />
 * 
 * // Edit mode
 * <ProductDialog
 *   product={selectedProduct}
 *   open={isOpen}
 *   onOpenChange={setIsOpen}
 *   onSuccess={() => toast({ title: 'Product updated!' })}
 * />
 * ```
 */
export function ProductDialog({
  product,
  open,
  onOpenChange,
  onSuccess,
}: ProductDialogProps) {
  const { toast } = useToast();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const isEditMode = !!product;

  const form = useForm({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      name: product?.name || "",
      description: product?.description || "",
      rate: product?.rate || 0,
      gstPercent: product?.gstPercent ?? 18,
    },
  });

  // Reset form when dialog opens/closes or product changes
  React.useEffect(() => {
    if (open) {
      form.reset({
        name: product?.name || "",
        description: product?.description || "",
        rate: product?.rate || 0,
        gstPercent: product?.gstPercent ?? 18,
      });
    }
  }, [open, product, form]);

  const onSubmit = async (data: CreateProductInput) => {
    try {
      if (isEditMode) {
        await updateProduct.mutateAsync({
          id: product._id,
          data,
        });
        toast({
          title: "Success",
          description: "Product updated successfully",
        });
      } else {
        await createProduct.mutateAsync(data);
        toast({
          title: "Success",
          description: "Product created successfully",
        });
      }
      onOpenChange(false);
      form.reset();
      onSuccess?.();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to save product",
        variant: "destructive",
      });
    }
  };

  const isLoading = createProduct.isPending || updateProduct.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isEditMode ? "Edit Product" : "Create Product"}
          </DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Update the product information below."
              : "Add a new product to the system."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Product Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter product name"
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter product description"
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="rate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rate</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="Enter rate"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormDescription>
                    Price per unit (minimum 0.01)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="gstPercent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>GST Percent</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      placeholder="Enter GST percentage"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormDescription>
                    GST percentage (0-100, default is 18)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditMode ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
