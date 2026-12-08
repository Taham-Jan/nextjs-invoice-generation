"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCompanies } from "@/lib/hooks/use-companies";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Props for the CompanySelect component
 */
export interface CompanySelectProps {
  /** Currently selected company ID */
  value?: string;
  /** Callback fired when selection changes */
  onValueChange: (value: string) => void;
  /** Whether the select is disabled */
  disabled?: boolean;
  /** Placeholder text when no company is selected */
  placeholder?: string;
  /** Whether to show only active companies (default: true) */
  activeOnly?: boolean;
}

/**
 * Searchable company select component
 * 
 * Displays companies in a dropdown with search functionality.
 * Automatically fetches companies from the API and handles loading/error states.
 * 
 * @component
 * @example
 * ```tsx
 * <CompanySelect
 *   value={selectedCompanyId}
 *   onValueChange={setSelectedCompanyId}
 *   placeholder="Choose a company"
 *   activeOnly={true}
 * />
 * ```
 */
export function CompanySelect({
  value,
  onValueChange,
  disabled = false,
  placeholder = "Select a company...",
  activeOnly = true,
}: CompanySelectProps) {
  const { data: companies, isLoading, error } = useCompanies(
    activeOnly ? { active: "true" } : undefined
  );

  if (isLoading) {
    return <Skeleton className="h-10 w-full" />;
  }

  if (error) {
    return (
      <div className="text-sm text-destructive">
        Failed to load companies
      </div>
    );
  }

  if (!companies || companies.length === 0) {
    return (
      <div className="text-sm text-muted-foreground">
        No companies available
      </div>
    );
  }

  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {companies.map((company) => (
          <SelectItem key={company._id} value={company._id}>
            {company.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
