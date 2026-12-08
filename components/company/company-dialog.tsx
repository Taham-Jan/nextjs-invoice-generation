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
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Company } from "@/types/company";
import {
  createCompanySchema,
  CreateCompanyInput,
} from "@/lib/validations/company-schema";
import {
  useCreateCompany,
  useUpdateCompany,
} from "@/lib/hooks/use-companies";
import { useToast } from "@/hooks/use-toast";

/**
 * Props for the CompanyDialog component
 */
export interface CompanyDialogProps {
  /** Company to edit (undefined for create mode) */
  company?: Company;
  /** Whether the dialog is open */
  open: boolean;
  /** Callback to control dialog open state */
  onOpenChange: (open: boolean) => void;
  /** Callback fired after successful create/update */
  onSuccess?: () => void;
}

/**
 * Company create/edit dialog component
 * 
 * Provides a modal form for creating new companies or editing existing ones.
 * Automatically detects mode based on whether a company prop is provided.
 * Includes form validation, loading states, and error handling.
 * 
 * @component
 * @example
 * ```tsx
 * // Create mode
 * <CompanyDialog
 *   open={isOpen}
 *   onOpenChange={setIsOpen}
 *   onSuccess={() => toast({ title: 'Company created!' })}
 * />
 * 
 * // Edit mode
 * <CompanyDialog
 *   company={selectedCompany}
 *   open={isOpen}
 *   onOpenChange={setIsOpen}
 *   onSuccess={() => toast({ title: 'Company updated!' })}
 * />
 * ```
 */
export function CompanyDialog({
  company,
  open,
  onOpenChange,
  onSuccess,
}: CompanyDialogProps) {
  const { toast } = useToast();
  const createCompany = useCreateCompany();
  const updateCompany = useUpdateCompany();

  const isEditMode = !!company;

  const form = useForm<CreateCompanyInput>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: {
      name: company?.name || "",
      address: company?.address || "",
      salesTaxRegistrationNo: company?.salesTaxRegistrationNo || "",
      ntn: company?.ntn || "",
    },
  });

  // Reset form when dialog opens/closes or company changes
  React.useEffect(() => {
    if (open) {
      form.reset({
        name: company?.name || "",
        address: company?.address || "",
        salesTaxRegistrationNo: company?.salesTaxRegistrationNo || "",
        ntn: company?.ntn || "",
      });
    }
  }, [open, company, form]);

  const onSubmit = async (data: CreateCompanyInput) => {
    try {
      if (isEditMode) {
        await updateCompany.mutateAsync({
          id: company._id,
          data,
        });
        toast({
          title: "Success",
          description: "Company updated successfully",
        });
      } else {
        await createCompany.mutateAsync(data);
        toast({
          title: "Success",
          description: "Company created successfully",
        });
      }
      onOpenChange(false);
      form.reset();
      onSuccess?.();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to save company",
        variant: "destructive",
      });
    }
  };

  const isLoading = createCompany.isPending || updateCompany.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isEditMode ? "Edit Company" : "Create Company"}
          </DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Update the company information below."
              : "Add a new company to the system."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter company name"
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
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter company address"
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
              name="salesTaxRegistrationNo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sales Tax Registration No.</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter sales tax registration number"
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
              name="ntn"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>NTN</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter NTN"
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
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
