import { AppShell } from "@/components/layout/app-shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dashboard-shell">
      <a href="#main-content" className="skip-to-main">
        Skip to main content
      </a>
      <AppShell>{children}</AppShell>
    </div>
  );
}
