"use client";

import { StatsCard } from "@/components/dashboard/stats-card";
import { RecentInvoices } from "@/components/dashboard/recent-invoices";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { useInvoices } from "@/lib/hooks/use-invoices";
import { useCompanies } from "@/lib/hooks/use-companies";
import { useProducts } from "@/lib/hooks/use-products";
import { FileText, Building2, Package, TrendingUp } from "lucide-react";
import { useMemo } from "react";

export default function DashboardPage() {
  // Fetch data
  const { data: invoicesData, isLoading: invoicesLoading } = useInvoices({ limit: 5 });
  const { data: companies, isLoading: companiesLoading } = useCompanies({ active: "true" });
  const { data: products, isLoading: productsLoading } = useProducts({ active: "true" });

  // Calculate metrics
  const metrics = useMemo(() => {
    const totalInvoices = invoicesData?.total || 0;
    const activeCompanies = companies?.length || 0;
    const activeProducts = products?.length || 0;

    // Calculate this month's invoices
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonthInvoices =
      invoicesData?.invoices?.filter((invoice) => {
        const invoiceDate = new Date(invoice.invoiceDate);
        return invoiceDate >= firstDayOfMonth;
      }).length || 0;

    return {
      totalInvoices,
      activeCompanies,
      activeProducts,
      thisMonthInvoices,
    };
  }, [invoicesData, companies, products]);

  const isLoading = invoicesLoading || companiesLoading || productsLoading;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">Welcome to your invoice management system</p>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Total Invoices"
          value={isLoading ? "..." : metrics.totalInvoices}
          description={
            metrics.totalInvoices === 0
              ? "No invoices yet"
              : `${metrics.totalInvoices} invoice${metrics.totalInvoices === 1 ? "" : "s"} created`
          }
          icon={FileText}
          delay={0}
        />
        <StatsCard
          title="Active Companies"
          value={isLoading ? "..." : metrics.activeCompanies}
          description={
            metrics.activeCompanies === 0
              ? "No companies yet"
              : `${metrics.activeCompanies} active compan${metrics.activeCompanies === 1 ? "y" : "ies"}`
          }
          icon={Building2}
          delay={0.1}
        />
        <StatsCard
          title="Active Products"
          value={isLoading ? "..." : metrics.activeProducts}
          description={
            metrics.activeProducts === 0
              ? "No products yet"
              : `${metrics.activeProducts} active product${metrics.activeProducts === 1 ? "" : "s"}`
          }
          icon={Package}
          delay={0.2}
        />
        <StatsCard
          title="This Month"
          value={isLoading ? "..." : metrics.thisMonthInvoices}
          description={
            metrics.thisMonthInvoices === 0
              ? "No invoices this month"
              : `${metrics.thisMonthInvoices} invoice${metrics.thisMonthInvoices === 1 ? "" : "s"} this month`
          }
          icon={TrendingUp}
          delay={0.3}
        />
      </div>

      {/* Quick Actions */}
      <QuickActions />

      {/* Recent Invoices */}
      <RecentInvoices invoices={invoicesData?.invoices || []} isLoading={invoicesLoading} />
    </div>
  );
}
