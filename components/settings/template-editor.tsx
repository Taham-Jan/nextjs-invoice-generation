"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, Code2, Save, RotateCcw, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/shared/field";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { TemplateTheme } from "@/lib/config/templates";
import type { RenderedDocument } from "@/lib/services/template-service";
import { cn } from "@/lib/utils";

type EditorTab = "html" | "css" | "theme";
type PreviewDevice = "desktop" | "mobile";

export interface TemplateEditorValue {
  name: string;
  html: string;
  css: string;
  theme: TemplateTheme;
}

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

const editorClass =
  "block min-h-[22rem] w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function TemplateEditor({
  initial,
  previewEndpoint,
  onSave,
  readOnly = false,
}: {
  initial: TemplateEditorValue;
  previewEndpoint: string;
  onSave: (value: TemplateEditorValue) => Promise<void>;
  readOnly?: boolean;
}) {
  const [name, setName] = useState(initial.name);
  const [html, setHtml] = useState(initial.html);
  const [css, setCss] = useState(initial.css);
  const [theme, setTheme] = useState<TemplateTheme>(initial.theme);
  const [tab, setTab] = useState<EditorTab>("html");
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [preview, setPreview] = useState<RenderedDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const dirty =
    name !== initial.name ||
    html !== initial.html ||
    css !== initial.css ||
    theme.primaryColor !== initial.theme.primaryColor ||
    theme.accentColor !== initial.theme.accentColor ||
    theme.fontFamily !== initial.theme.fontFamily;

  const srcDoc = useMemo(() => (preview ? composeDocument(preview) : ""), [preview]);

  async function runPreview() {
    const request = latestRequest.current + 1;
    latestRequest.current = request;
    setPreviewing(true);
    setError(null);
    try {
      const result = await apiClient.post<RenderedDocument>(previewEndpoint, {
        html,
        css,
        theme,
      });
      if (latestRequest.current === request) setPreview(result);
    } catch (err) {
      if (latestRequest.current === request) {
        setError(err instanceof ApiClientError ? err.message : "Could not render preview.");
      }
    } finally {
      if (latestRequest.current === request) setPreviewing(false);
    }
  }

  // Debounced live preview whenever the document changes.
  useEffect(() => {
    const handle = setTimeout(() => {
      void runPreview();
    }, 600);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, css, theme.primaryColor, theme.accentColor, theme.fontFamily]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({ name: name.trim(), html, css, theme });
      setSavedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the template.");
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setName(initial.name);
    setHtml(initial.html);
    setCss(initial.css);
    setTheme(initial.theme);
    setError(null);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <Field label="Template name" htmlFor="template-name" className="w-full sm:max-w-xs">
          <Input
            id="template-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={readOnly}
            required
          />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          {savedAt ? (
            <span className="text-xs text-muted-foreground">Saved at {savedAt}</span>
          ) : null}
          {!readOnly ? (
            <>
              <Button type="button" variant="outline" onClick={reset} disabled={!dirty || saving}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset
              </Button>
              <Button type="submit" disabled={saving || !dirty}>
                <Save className="mr-2 h-4 w-4" />
                {saving ? "Saving…" : "Save new version"}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <FormError message={error} />

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-1 border-b bg-muted/30 p-1.5">
            {(
              [
                { key: "html", label: "HTML", icon: Code2 },
                { key: "css", label: "CSS", icon: Eye },
                { key: "theme", label: "Theme", icon: Monitor },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                    tab === item.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  aria-pressed={tab === item.key}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="p-3">
            {tab === "html" ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Use <code className="rounded bg-muted px-1">{"{{path}}"}</code> placeholders,{" "}
                  <code className="rounded bg-muted px-1">{"{{#if path}}"}</code> and{" "}
                  <code className="rounded bg-muted px-1">{"{{#items}}"}</code> loops. Values are
                  escaped and the result is sanitised.
                </p>
                <textarea
                  value={html}
                  onChange={(event) => setHtml(event.target.value)}
                  disabled={readOnly}
                  spellCheck={false}
                  className={editorClass}
                  aria-label="Template HTML"
                />
              </div>
            ) : null}

            {tab === "css" ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Appended to the document &lt;head&gt;. Inline styles are safest for email and PDF
                  output.
                </p>
                <textarea
                  value={css}
                  onChange={(event) => setCss(event.target.value)}
                  disabled={readOnly}
                  spellCheck={false}
                  className={editorClass}
                  aria-label="Template CSS"
                />
              </div>
            ) : null}

            {tab === "theme" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Primary colour" htmlFor="theme-primary">
                  <div className="flex items-center gap-2">
                    <input
                      id="theme-primary"
                      type="color"
                      value={theme.primaryColor}
                      onChange={(event) =>
                        setTheme({ ...theme, primaryColor: event.target.value })
                      }
                      disabled={readOnly}
                      className="h-10 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                    />
                    <Input
                      value={theme.primaryColor}
                      onChange={(event) =>
                        setTheme({ ...theme, primaryColor: event.target.value })
                      }
                      disabled={readOnly}
                      className="font-mono text-xs"
                    />
                  </div>
                </Field>
                <Field label="Accent colour" htmlFor="theme-accent">
                  <div className="flex items-center gap-2">
                    <input
                      id="theme-accent"
                      type="color"
                      value={theme.accentColor}
                      onChange={(event) =>
                        setTheme({ ...theme, accentColor: event.target.value })
                      }
                      disabled={readOnly}
                      className="h-10 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                    />
                    <Input
                      value={theme.accentColor}
                      onChange={(event) =>
                        setTheme({ ...theme, accentColor: event.target.value })
                      }
                      disabled={readOnly}
                      className="font-mono text-xs"
                    />
                  </div>
                </Field>
                <Field
                  label="Font family"
                  htmlFor="theme-font"
                  className="sm:col-span-2"
                  hint="Falls back to a safe sans-serif stack in the document."
                >
                  <Input
                    id="theme-font"
                    value={theme.fontFamily}
                    onChange={(event) => setTheme({ ...theme, fontFamily: event.target.value })}
                    disabled={readOnly}
                  />
                </Field>
                <p className="text-xs text-muted-foreground sm:col-span-2">
                  Theme values are exposed as{" "}
                  <code className="rounded bg-muted px-1">{"{{theme.primaryColor}}"}</code>,{" "}
                  <code className="rounded bg-muted px-1">{"{{theme.accentColor}}"}</code> and{" "}
                  <code className="rounded bg-muted px-1">{"{{theme.fontFamily}}"}</code>.
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b bg-muted/30 px-3 py-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Live preview
              {previewing ? <span className="text-[0.68rem]">rendering…</span> : null}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDevice("desktop")}
                className={cn(
                  "rounded-md p-1.5 transition-colors",
                  device === "desktop"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
                aria-label="Desktop preview"
                aria-pressed={device === "desktop"}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDevice("mobile")}
                className={cn(
                  "rounded-md p-1.5 transition-colors",
                  device === "mobile"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
                aria-label="Mobile preview"
                aria-pressed={device === "mobile"}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="flex justify-center bg-muted/20 p-3">
            {srcDoc ? (
              <iframe
                title="Template preview"
                srcDoc={srcDoc}
                sandbox=""
                className={cn(
                  "h-[22rem] rounded-md border bg-white shadow-sm transition-all",
                  device === "mobile" ? "w-[22rem] max-w-full" : "w-full"
                )}
              />
            ) : (
              <div className="flex h-[22rem] w-full items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
                {previewing ? "Rendering preview…" : "Preview will appear here."}
              </div>
            )}
          </div>
        </section>
      </div>

      {readOnly ? null : (
        <div className="flex justify-end">
          <Button type="submit" disabled={saving || !dirty}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Saving…" : "Save new version"}
          </Button>
        </div>
      )}
    </form>
  );
}
