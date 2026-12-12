"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingScreen } from "@/components/shared/loading-screen";
import apiClient from "@/lib/api/client";
import type { RenderedDocument } from "@/lib/services/template-service";
import { composeInvoiceDocument } from "@/lib/utils/invoice-document";

export default function InvoicePrintPage() {
  const params = useParams<{ id: string }>();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [frameReady, setFrameReady] = useState(false);
  const [fontError, setFontError] = useState(false);

  const query = useQuery({
    queryKey: ["invoice", "document", params.id],
    queryFn: () =>
      apiClient
        .get<{ document: RenderedDocument }>(`/invoices/${params.id}/document`)
        .then((result) => result.document),
    enabled: Boolean(params.id),
  });

  const srcDoc = useMemo(
    () => (query.data ? composeInvoiceDocument(query.data) : ""),
    [query.data]
  );

  useEffect(() => {
    document.title = "Invoice document";
  }, []);

  useEffect(() => {
    setFrameReady(false);
    setFontError(false);
  }, [srcDoc]);

  async function handleFrameLoad() {
    const invoiceDocument = frameRef.current?.contentDocument;
    if (!invoiceDocument) {
      setFontError(true);
      return;
    }

    try {
      const [manrope, instrumentSerif] = await Promise.all([
        invoiceDocument.fonts.load('400 16px "Manrope"', "Invoice 0123456789"),
        invoiceDocument.fonts.load('400 32px "Instrument Serif"', "INVOICE"),
      ]);
      await invoiceDocument.fonts.ready;
      if (manrope.length === 0 || instrumentSerif.length === 0) {
        throw new Error("Invoice fonts were not available to the print document");
      }
      setFrameReady(true);
    } catch {
      setFontError(true);
    }
  }

  if (query.isLoading) return <LoadingScreen label="Preparing document" />;

  return (
    <div className="min-h-screen bg-muted/40">
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/invoices/${params.id}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to invoice
          </Link>
        </Button>
        <Button
          size="sm"
          onClick={() => frameRef.current?.contentWindow?.print()}
          disabled={!frameReady}
        >
          <Printer className="mr-2 h-4 w-4" />
          {frameReady
            ? "Print / Save PDF"
            : fontError
              ? "Fonts unavailable"
              : "Preparing document…"}
        </Button>
      </div>

      {query.isError || !query.data ? (
        <div className="mx-auto max-w-xl px-6 py-20 text-center">
          <p className="text-sm font-semibold text-foreground">
            The document could not be rendered
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Return to the invoice and try again, or retry the request below.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RotateCcw className="mr-2 h-3.5 w-3.5" />
              Retry
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/invoices/${params.id}`}>Back to invoice</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-[210mm] px-3 py-6">
          {fontError ? (
            <p role="alert" className="mb-3 text-sm text-destructive">
              The invoice fonts could not be loaded. Reload the page to try again before printing.
            </p>
          ) : null}
          {/* Scripts remain blocked; allow-modals lets the parent trigger print(). */}
          <iframe
            ref={frameRef}
            title="Invoice document"
            srcDoc={srcDoc}
            sandbox="allow-same-origin allow-modals"
            onLoad={() => void handleFrameLoad()}
            className="h-[min(80dvh,1200px)] min-h-[32rem] w-full rounded-lg border bg-white shadow-lg"
          />
        </div>
      )}
    </div>
  );
}
