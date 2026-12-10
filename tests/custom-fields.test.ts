import { describe, expect, it } from "vitest";
import type { CustomFieldDefinition } from "@/lib/config/forms";
import { validateCustomFields } from "@/lib/validation/custom-fields";

function field(overrides: Partial<CustomFieldDefinition>): CustomFieldDefinition {
  return {
    key: "field",
    label: "Field",
    type: "text",
    section: "details",
    order: 1,
    required: false,
    visible: true,
    width: "full",
    validation: { preset: "none" },
    ...overrides,
  };
}

describe("validateCustomFields", () => {
  it("strips unknown keys", () => {
    const output = validateCustomFields([field({ key: "po" })], {
      po: "PO-1",
      injected: "should not survive",
    });
    expect(output).toEqual({ po: "PO-1" });
    expect(output.injected).toBeUndefined();
  });

  it("skips invisible fields entirely", () => {
    const output = validateCustomFields([field({ key: "hidden", visible: false })], {
      hidden: "value",
    });
    expect(output).toEqual({});
  });

  it("enforces required fields", () => {
    expect(() =>
      validateCustomFields([field({ key: "po", required: true, label: "PO number" })], {})
    ).toThrow(/PO number/);
  });

  it("validates select options", () => {
    const definition = field({ key: "tier", type: "select", options: ["A", "B"] });
    expect(validateCustomFields([definition], { tier: "A" })).toEqual({ tier: "A" });
    expect(() => validateCustomFields([definition], { tier: "C" })).toThrow();
  });

  it("validates every multiselect value", () => {
    const definition = field({ key: "tags", type: "multiselect", options: ["x", "y"] });
    expect(validateCustomFields([definition], { tags: ["x", "y"] })).toEqual({
      tags: ["x", "y"],
    });
    expect(() => validateCustomFields([definition], { tags: ["x", "z"] })).toThrow();
  });

  it("coerces numeric strings and enforces ranges", () => {
    const definition = field({
      key: "qty",
      type: "number",
      validation: { preset: "none", min: 1, max: 10 },
    });
    expect(validateCustomFields([definition], { qty: "5" })).toEqual({ qty: 5 });
    expect(() => validateCustomFields([definition], { qty: "11" })).toThrow();
    expect(() => validateCustomFields([definition], { qty: "abc" })).toThrow();
  });

  it("coerces checkbox values", () => {
    const definition = field({ key: "gift", type: "checkbox" });
    expect(validateCustomFields([definition], { gift: "1" })).toEqual({ gift: true });
    expect(validateCustomFields([definition], { gift: false })).toEqual({ gift: false });
  });

  it("applies format presets and typed validation", () => {
    expect(() =>
      validateCustomFields([field({ key: "email", type: "email" })], { email: "not-an-email" })
    ).toThrow();
    expect(
      validateCustomFields([field({ key: "email", type: "email" })], { email: "a@b.co" })
    ).toEqual({ email: "a@b.co" });
  });

  it("enforces max length", () => {
    const definition = field({ key: "code", validation: { preset: "none", maxLength: 3 } });
    expect(() => validateCustomFields([definition], { code: "abcd" })).toThrow();
  });
});
