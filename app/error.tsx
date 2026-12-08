"use client";

import { useEffect } from "react";
import { PageError } from "@/components/shared/error-display";

/**
 * Root error boundary for Next.js App Router
 * Catches errors in the application and displays a user-friendly message
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="container mx-auto p-6">
      <PageError
        title="Application Error"
        message={error.message || "An unexpected error occurred in the application."}
        onRetry={reset}
      />
    </div>
  );
}
