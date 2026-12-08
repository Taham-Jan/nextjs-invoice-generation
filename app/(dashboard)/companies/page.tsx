"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CompanyTable } from "@/components/company/company-table";
import { CompanyDialog } from "@/components/company/company-dialog";
import { useCompanies, useDeleteCompany } from "@/lib/hooks/use-companies";
import { Company } from "@/types/company";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorDisplay } from "@/components/shared/error-display";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Company management page
 * Provides CRUD operations for companies with search and filter
 */
export default function CompaniesPage() {
  const { toast } = useToast();
  const { data: companies, isLoading, error, refetch } = useCompanies();
  const deleteCompany = useDeleteCompany();

  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [editingCompany, setEditingCompany] = React.useState<Company | undefined>();
  const [deletingCompany, setDeletingCompany] = React.useState<Company | undefined>();

  const handleEdit = (company: Company) => {
    setEditingCompany(company);
  };

  const handleDelete = (company: Company) => {
    setDeletingCompany(company);
  };

  const confirmDelete = async () => {
    if (!deletingCompany) return;

    try {
      await deleteCompany.mutateAsync(deletingCompany._id);
      toast({
        title: "Success",
        description: "Company deleted successfully",
      });
      setDeletingCompany(undefined);
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to delete company",
        variant: "destructive",
      });
    }
  };

  const handleSuccess = () => {
    refetch();
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Companies</h2>
          <p className="text-muted-foreground">
            Manage your company information
          </p>
        </div>
        <ErrorDisplay
          title="Failed to load companies"
          message={error instanceof Error ? error.message : "An error occurred"}
          onRetry={refetch}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Companies</h2>
          <p className="text-muted-foreground">
            Manage your company information
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Company
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Companies</CardTitle>
          <CardDescription>
            View and manage all companies in the system
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-[400px] w-full" />
            </div>
          ) : (
            <CompanyTable
              companies={companies || []}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CompanyDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onSuccess={handleSuccess}
      />

      {/* Edit Dialog */}
      <CompanyDialog
        company={editingCompany}
        open={!!editingCompany}
        onOpenChange={(open) => !open && setEditingCompany(undefined)}
        onSuccess={handleSuccess}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deletingCompany}
        onOpenChange={(open) => !open && setDeletingCompany(undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Company</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{deletingCompany?.name}&quot;?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingCompany(undefined)}
              disabled={deleteCompany.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteCompany.isPending}
            >
              {deleteCompany.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
