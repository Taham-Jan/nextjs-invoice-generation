"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CompanySelect } from "@/components/company/company-select";
import { LineItemRow } from "./line-item-row";
import { InvoiceSummary } from "./invoice-summary";
import { createInvoiceSchema } from "@/lib/validations/invoice-schema";
import { CreateInvoiceInput } from "@/types/invoice";
import { Invoice } from "@/types/invoice";
import { AnimatePresence } from "framer-motion";
import { formatDate } from "@/lib/utils/date";
import { useToast } from "@/hooks/use-toast";
import apiClient, { ApiClientError } from "@/lib/api/client";

export interface InvoiceFormProps {
  onSuccess?: (invoice: Invoice) => void;
  onPreview?: (data: CreateInvoiceInput) => void;
}

export function InvoiceForm({ onSuccess, onPreview }: InvoiceFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<CreateInvoiceInput>({
    resolver: zodResolver(createInvoiceSchema),
    defaultValues: {
      invoiceDate: formatDate(new Date()),
      companyId: "",
      lineItems: [{ productId: "", quantity: 1 }],
    },
  });

  const addLineItem = () => {
    const currentLineItems = form.getValues("lineItems");
    form.setValue("lineItems", [...currentLineItems, { productId: "", quantity: 1 }]);
  };

  const removeLineItem = (index: number) => {
    const currentLineItems = form.getValues("lineItems");
    if (currentLineItems.length > 1) {
      form.setValue(
        "lineItems",
        currentLineItems.filter((_, i) => i !== index)
      );
    }
  };

  const onSubmit = async (data: CreateInvoiceInput) => {
    try {
      setIsSubmitting(true);

      const result = await apiClient.post("/invoices", data);

      toast({
        title: "Success",
        description: `Invoice #${result.invoice.invoiceNumber} created successfully`,
      });

      if (onSuccess) {
        onSuccess(result.invoice);
      }

      form.reset({
        invoiceDate: formatDate(new Date()),
        companyId: "",
        lineItems: [{ productId: "", quantity: 1 }],
      });
    } catch (error) {
      console.error("Error creating invoice:", error);

      if (error instanceof ApiClientError) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to create invoice. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePreview = () => {
    form.handleSubmit((data) => {
      if (onPreview) {
        onPreview(data);
      }
    })();
  };

  const lineItems = form.watch("lineItems");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Invoice Details</CardTitle>
            <CardDescription>Enter the basic information for the invoice</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="invoiceDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Invoice Date</FormLabel>
                    <FormControl>
                      <Input type="text" placeholder="DD/MM/YYYY" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="companyId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company</FormLabel>
                    <FormControl>
                      <CompanySelect
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Select company..."
                        activeOnly={true}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Line Items</CardTitle>
                <CardDescription>Add products and quantities to the invoice</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
                <Plus className="h-4 w-4 mr-2" />
                Add Item
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <AnimatePresence mode="popLayout">
              {lineItems.map((_, index) => (
                <LineItemRow
                  key={`line-item-${index}`}
                  index={index}
                  form={form}
                  onRemove={() => removeLineItem(index)}
                  canRemove={lineItems.length > 1}
                />
              ))}
            </AnimatePresence>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <InvoiceSummary form={form} />
          </div>

          <div className="flex flex-col justify-end space-y-3">
            {onPreview && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handlePreview}
                disabled={isSubmitting}
              >
                <FileText className="h-4 w-4 mr-2" />
                Preview Invoice
              </Button>
            )}
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSubmitting ? "Creating..." : "Create Invoice"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
