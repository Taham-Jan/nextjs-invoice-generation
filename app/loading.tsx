import { PageSkeleton } from "@/components/shared/loading-skeleton";

/**
 * Root loading component for Next.js App Router
 * Displayed while pages are loading
 */
export default function Loading() {
  return (
    <div className="container mx-auto p-6">
      <PageSkeleton />
    </div>
  );
}
