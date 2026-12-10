"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/shared/field";
import {
  FIELD_TYPES,
  VALIDATION_PRESETS,
  type CoreFieldConfig,
  type CustomFieldDefinition,
  type FieldType,
  type InvoiceFormDefinition,
  type ValidationPreset,
} from "@/lib/config/forms";
import { cn } from "@/lib/utils";

function slugKey(label: string, suffix = ""): string {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^[0-9]/, "f");
  return `${base || "section"}${suffix}`;
}

const inputClass =
  "flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function FormDesigner({
  initial,
  initialName,
  onSave,
  readOnly = false,
}: {
  initial: InvoiceFormDefinition;
  initialName: string;
  onSave: (input: { name: string; definition: InvoiceFormDefinition }) => Promise<void>;
  readOnly?: boolean;
}) {
  const [name, setName] = useState(initialName);
  const [definition, setDefinition] = useState<InvoiceFormDefinition>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  function updateSection(index: number, patch: Partial<InvoiceFormDefinition["sections"][number]>) {
    setDefinition((current) => ({
      ...current,
      sections: current.sections.map((section, i) =>
        i === index ? { ...section, ...patch } : section
      ),
    }));
  }

  function addSection() {
    const key = slugKey("section", `_${definition.sections.length + 1}`);
    setDefinition((current) => ({
      ...current,
      sections: [
        ...current.sections,
        { key, label: "New section", order: current.sections.length + 1 },
      ],
    }));
  }

  function removeSection(index: number) {
    const section = definition.sections[index];
    if (definition.sections.length <= 1) {
      setError("At least one section is required.");
      return;
    }
    const inUse =
      definition.coreFields.some((field) => field.section === section.key) ||
      definition.customFields.some((field) => field.section === section.key);
    if (inUse) {
      setError(`Move or remove fields in "${section.label}" before deleting the section.`);
      return;
    }
    setDefinition((current) => ({
      ...current,
      sections: current.sections.filter((_, i) => i !== index),
    }));
    setError(null);
  }

  function updateCustomField(index: number, patch: Partial<CustomFieldDefinition>) {
    setDefinition((current) => ({
      ...current,
      customFields: current.customFields.map((field, i) =>
        i === index ? { ...field, ...patch } : field
      ),
    }));
  }

  function addCustomField() {
    const section = definition.sections[0]?.key ?? "details";
    const key = `field_${Date.now().toString(36)}`;
    const field: CustomFieldDefinition = {
      key,
      label: "New field",
      type: "text",
      section,
      order: definition.customFields.length + 1,
      required: false,
      visible: true,
      placeholder: "",
      helpText: "",
      options: [],
      width: "full",
      validation: { preset: "none" },
    };
    setDefinition((current) => ({
      ...current,
      customFields: [...current.customFields, field],
    }));
  }

  function removeCustomField(index: number) {
    setDefinition((current) => ({
      ...current,
      customFields: current.customFields.filter((_, i) => i !== index),
    }));
  }

  function updateCoreField(index: number, patch: Partial<CoreFieldConfig>) {
    setDefinition((current) => ({
      ...current,
      coreFields: current.coreFields.map((field, i) =>
        i === index ? { ...field, ...patch } : field
      ),
    }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({ name, definition });
      setSavedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the form.");
    } finally {
      setSaving(false);
    }
  }

  const coreFieldLabel = (key: string) =>
    key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-end sm:justify-between">
        <Field label="Form name" htmlFor="form-name" className="sm:max-w-xs">
          <Input
            id="form-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={readOnly}
            required
          />
        </Field>
        {readOnly ? null : (
          <div className="flex items-center gap-3">
            {savedAt ? (
              <span className="text-xs text-muted-foreground">Saved at {savedAt}</span>
            ) : null}
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save new version"}
            </Button>
          </div>
        )}
      </div>

      <FormError message={error} />

      <section className="rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Sections</h2>
            <p className="text-xs text-muted-foreground">
              Group fields into sections. Order controls rendering position.
            </p>
          </div>
          {readOnly ? null : (
            <Button type="button" variant="outline" size="sm" onClick={addSection}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add section
            </Button>
          )}
        </div>

        <div className="mt-4 space-y-2">
          {definition.sections.map((section, index) => (
            <div
              key={section.key}
              className="grid gap-2 rounded-lg border bg-background/50 p-3 sm:grid-cols-[1fr_1fr_5rem_2.5rem] sm:items-end"
            >
              <Field label="Label" htmlFor={`section-label-${index}`}>
                <Input
                  id={`section-label-${index}`}
                  value={section.label}
                  onChange={(event) => updateSection(index, { label: event.target.value })}
                  disabled={readOnly}
                  className="h-9"
                />
              </Field>
              <Field label="Key" htmlFor={`section-key-${index}`}>
                <Input
                  id={`section-key-${index}`}
                  value={section.key}
                  onChange={(event) =>
                    updateSection(index, {
                      key: event.target.value.replace(/[^a-zA-Z0-9_]/g, "_"),
                    })
                  }
                  disabled={readOnly}
                  className="h-9 font-mono text-xs"
                />
              </Field>
              <Field label="Order" htmlFor={`section-order-${index}`}>
                <Input
                  id={`section-order-${index}`}
                  type="number"
                  min={0}
                  value={section.order}
                  onChange={(event) => updateSection(index, { order: Number(event.target.value) })}
                  disabled={readOnly}
                  className="h-9"
                />
              </Field>
              {readOnly ? (
                <span />
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-muted-foreground hover:text-destructive"
                  onClick={() => removeSection(index)}
                  aria-label={`Remove ${section.label}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-sm font-semibold">Core fields</h2>
          <p className="text-xs text-muted-foreground">
            Customer and invoice date must stay visible and required for integrity.
          </p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[42rem] text-sm">
            <thead>
              <tr className="border-b text-left text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Field</th>
                <th className="py-2 pr-3 font-semibold">Label</th>
                <th className="py-2 pr-3 font-semibold">Section</th>
                <th className="py-2 pr-3 font-semibold">Order</th>
                <th className="py-2 pr-3 text-center font-semibold">Visible</th>
                <th className="py-2 text-center font-semibold">Required</th>
              </tr>
            </thead>
            <tbody>
              {definition.coreFields.map((field, index) => {
                const locked = field.key === "customer" || field.key === "invoiceDate";
                return (
                  <tr key={field.key} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-mono text-xs text-muted-foreground">
                      {field.key}
                    </td>
                    <td className="py-2 pr-3">
                      <Input
                        value={field.label}
                        onChange={(event) => updateCoreField(index, { label: event.target.value })}
                        disabled={readOnly}
                        className="h-9"
                        aria-label={`${coreFieldLabel(field.key)} label`}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <select
                        value={field.section}
                        onChange={(event) => updateCoreField(index, { section: event.target.value })}
                        disabled={readOnly}
                        className={inputClass}
                        aria-label={`${coreFieldLabel(field.key)} section`}
                      >
                        {definition.sections.map((section) => (
                          <option key={section.key} value={section.key}>
                            {section.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      <Input
                        type="number"
                        min={0}
                        value={field.order}
                        onChange={(event) => updateCoreField(index, { order: Number(event.target.value) })}
                        disabled={readOnly}
                        className="h-9 w-20"
                        aria-label={`${coreFieldLabel(field.key)} order`}
                      />
                    </td>
                    <td className="py-2 pr-3 text-center">
                      <input
                        type="checkbox"
                        checked={field.visible}
                        onChange={(event) => updateCoreField(index, { visible: event.target.checked })}
                        disabled={readOnly || locked}
                        className="h-4 w-4 rounded border-input accent-primary"
                        aria-label={`${coreFieldLabel(field.key)} visible`}
                      />
                    </td>
                    <td className="py-2 text-center">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(event) => updateCoreField(index, { required: event.target.checked })}
                        disabled={readOnly || locked}
                        className="h-4 w-4 rounded border-input accent-primary"
                        aria-label={`${coreFieldLabel(field.key)} required`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Custom fields</h2>
            <p className="text-xs text-muted-foreground">
              Validated on the server with safe presets. Unknown values are stripped.
            </p>
          </div>
          {readOnly ? null : (
            <Button type="button" variant="outline" size="sm" onClick={addCustomField}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add field
            </Button>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {definition.customFields.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No custom fields yet.
            </p>
          ) : null}

          {definition.customFields.map((field, index) => (
            <div key={`${field.key}-${index}`} className="rounded-lg border bg-background/50 p-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Key" htmlFor={`cf-key-${index}`}>
                  <Input
                    id={`cf-key-${index}`}
                    value={field.key}
                    onChange={(event) =>
                      updateCustomField(index, {
                        key: event.target.value.replace(/[^a-zA-Z0-9_]/g, "_"),
                      })
                    }
                    disabled={readOnly}
                    className="h-9 font-mono text-xs"
                  />
                </Field>
                <Field label="Label" htmlFor={`cf-label-${index}`}>
                  <Input
                    id={`cf-label-${index}`}
                    value={field.label}
                    onChange={(event) => updateCustomField(index, { label: event.target.value })}
                    disabled={readOnly}
                    className="h-9"
                  />
                </Field>
                <Field label="Type" htmlFor={`cf-type-${index}`}>
                  <select
                    id={`cf-type-${index}`}
                    value={field.type}
                    onChange={(event) =>
                      updateCustomField(index, { type: event.target.value as FieldType })
                    }
                    disabled={readOnly}
                    className={inputClass}
                  >
                    {FIELD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Section" htmlFor={`cf-section-${index}`}>
                  <select
                    id={`cf-section-${index}`}
                    value={field.section}
                    onChange={(event) => updateCustomField(index, { section: event.target.value })}
                    disabled={readOnly}
                    className={inputClass}
                  >
                    {definition.sections.map((section) => (
                      <option key={section.key} value={section.key}>
                        {section.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Placeholder" htmlFor={`cf-placeholder-${index}`}>
                  <Input
                    id={`cf-placeholder-${index}`}
                    value={field.placeholder ?? ""}
                    onChange={(event) => updateCustomField(index, { placeholder: event.target.value })}
                    disabled={readOnly}
                    className="h-9"
                  />
                </Field>
                <Field label="Help text" htmlFor={`cf-help-${index}`}>
                  <Input
                    id={`cf-help-${index}`}
                    value={field.helpText ?? ""}
                    onChange={(event) => updateCustomField(index, { helpText: event.target.value })}
                    disabled={readOnly}
                    className="h-9"
                  />
                </Field>
                <Field label="Options (comma separated)" htmlFor={`cf-options-${index}`}>
                  <Input
                    id={`cf-options-${index}`}
                    value={(field.options ?? []).join(", ")}
                    onChange={(event) =>
                      updateCustomField(index, {
                        options: event.target.value
                          .split(",")
                          .map((option) => option.trim())
                          .filter(Boolean),
                      })
                    }
                    disabled={readOnly || !["select", "multiselect"].includes(field.type)}
                    className="h-9"
                  />
                </Field>
                <Field label="Validation preset" htmlFor={`cf-validation-${index}`}>
                  <select
                    id={`cf-validation-${index}`}
                    value={field.validation.preset}
                    onChange={(event) =>
                      updateCustomField(index, {
                        validation: {
                          ...field.validation,
                          preset: event.target.value as ValidationPreset,
                        },
                      })
                    }
                    disabled={readOnly}
                    className={inputClass}
                  >
                    {VALIDATION_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Order" htmlFor={`cf-order-${index}`}>
                  <Input
                    id={`cf-order-${index}`}
                    type="number"
                    min={0}
                    value={field.order}
                    onChange={(event) => updateCustomField(index, { order: Number(event.target.value) })}
                    disabled={readOnly}
                    className="h-9"
                  />
                </Field>
                <Field label="Width" htmlFor={`cf-width-${index}`}>
                  <select
                    id={`cf-width-${index}`}
                    value={field.width}
                    onChange={(event) =>
                      updateCustomField(index, {
                        width: event.target.value as CustomFieldDefinition["width"],
                      })
                    }
                    disabled={readOnly}
                    className={inputClass}
                  >
                    <option value="full">Full</option>
                    <option value="half">Half</option>
                    <option value="third">Third</option>
                  </select>
                </Field>
                <div className="flex items-end gap-4">
                  <label className="flex items-center gap-2 pb-2 text-sm">
                    <input
                      type="checkbox"
                      checked={field.visible}
                      onChange={(event) =>
                        updateCustomField(index, { visible: event.target.checked })
                      }
                      disabled={readOnly}
                      className="h-4 w-4 rounded border-input accent-primary"
                    />
                    Visible
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-sm">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) =>
                        updateCustomField(index, { required: event.target.checked })
                      }
                      disabled={readOnly}
                      className="h-4 w-4 rounded border-input accent-primary"
                    />
                    Required
                  </label>
                </div>
              </div>

              {readOnly ? null : (
                <div className="mt-2 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn("text-muted-foreground hover:text-destructive")}
                    onClick={() => removeCustomField(index)}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Remove field
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {readOnly ? null : (
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save new version"}
          </Button>
        </div>
      )}
    </form>
  );
}
