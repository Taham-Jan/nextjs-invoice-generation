import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dashboard-shell flex min-h-screen">
      {/* Skip to main content link for accessibility */}
      <a href="#main-content" className="skip-to-main">
        Skip to main content
      </a>

      <Sidebar />
      <div className="min-w-0 flex-1 lg:pl-64">
        <Header />
        <main id="main-content" className="p-6" role="main" aria-label="Main content">
          {children}
        </main>
      </div>
    </div>
  );
}
