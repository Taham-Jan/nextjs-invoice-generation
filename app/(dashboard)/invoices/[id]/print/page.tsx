"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingScreen } from "@/components/shared/loading-screen";
import apiClient from "@/lib/api/client";
import type { RenderedDocument } from "@/lib/services/template-service";

function composeDocument(document: RenderedDocument): string {
  const style = `<style>${document.css}</style>`;
  if (/<html[\s>]/i.test(document.html)) {
    if (document.html.includes("</head>")) {
      return document.html.replace("</head>", `${style}</head>`);
    }
    return style + document.html;
  }
  return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${style}</head><body>${document.html}</body></html>`;
}

export default function InvoicePrintPage() {
  const params = useParams<{ id: string }>();
  const frameRef = useRef<HTMLIFrameElement>(null);

  const query = useQuery({
    queryKey: ["invoice", "document", params.id],
    queryFn: () =>
      apiClient
        .get<{ document: RenderedDocument }>(`/invoices/${params.id}/document`)
        .then((result) => result.document),
    enabled: Boolean(params.id),
  });

  const srcDoc = useMemo(() => (query.data ? composeDocument(query.data) : ""), [query.data]);

  useEffect(() => {
    document.title = "Invoice document";
  }, []);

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
        <Button size="sm" onClick={() => frameRef.current?.contentWindow?.print()}>
          <Printer className="mr-2 h-4 w-4" />
          Print / Save PDF
        </Button>
      </div>

      {query.isError || !query.data ? (
        <div className="mx-auto max-w-xl px-6 py-20 text-center text-sm text-muted-foreground">
          The document could not be rendered. Return to the invoice and try again.
        </div>
      ) : (
        <div className="mx-auto max-w-[210mm] px-3 py-6">
          <iframe
            ref={frameRef}
            title="Invoice document"
            srcDoc={srcDoc}
            className="h-[calc(100vh-8rem)] w-full rounded-lg border bg-white shadow-lg"
          />
        </div>
      )}
    </div>
  );
}
