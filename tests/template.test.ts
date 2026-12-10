import { describe, expect, it } from "vitest";
import { renderDocument, renderTemplate } from "@/lib/services/template-service";
import type { ActiveTemplate } from "@/lib/services/template-service";

const template: ActiveTemplate = {
  id: null,
  version: 1,
  name: "Test",
  html: "",
  css: "",
  theme: {
    primaryColor: "#0f172a",
    accentColor: "#10b981",
    fontFamily: "Inter",
  },
  isDefault: true,
};

describe("renderTemplate", () => {
  it("interpolates scalar values", () => {
    expect(renderTemplate("<h1>{{customer.name}}</h1>", { customer: { name: "Acme" } })).toBe(
      "<h1>Acme</h1>"
    );
  });

  it("escapes interpolated values to prevent XSS", () => {
    const output = renderTemplate("<p>{{name}}</p>", { name: "<img src=x onerror=alert(1)>" });
    expect(output).not.toContain("<img");
    expect(output).toContain("&lt;img");
  });

  it("renders conditionals for truthy and falsy paths", () => {
    const source = "{{#if notes}}<p>{{notes}}</p>{{/if}}";
    expect(renderTemplate(source, { notes: "hello" })).toBe("<p>hello</p>");
    expect(renderTemplate(source, { notes: "" })).toBe("");
    expect(renderTemplate(source, {})).toBe("");
  });

  it("iterates items with per-item conditionals", () => {
    const source =
      "<ul>{{#items}}<li>{{item.name}}{{#if item.tax}} +tax{{/if}}</li>{{/items}}</ul>";
    const output = renderTemplate(source, {
      items: [
        { name: "A", tax: true },
        { name: "B", tax: false },
      ],
    });
    expect(output).toBe("<ul><li>A +tax</li><li>B</li></ul>");
  });

  it("renders nothing for an empty item list", () => {
    expect(renderTemplate("<ul>{{#items}}<li>x</li>{{/items}}</ul>", { items: [] })).toBe(
      "<ul></ul>"
    );
  });

  it("stringifies booleans and nulls predictably", () => {
    expect(renderTemplate("{{flag}}|{{missing}}", { flag: true })).toBe("Yes|");
  });
});

describe("renderDocument", () => {
  it("sanitizes rendered HTML and CSS as defence in depth", () => {
    const output = renderDocument(
      {
        ...template,
        html: `<p>{{note}}</p><script>alert(1)</script>`,
        css: `.a { color: red; background: url(https://evil.test/x.png); }`,
      },
      { note: "ok" }
    );
    expect(output.html).toContain("<p>ok</p>");
    expect(output.html).not.toContain("<script");
    expect(output.css).not.toContain("url(");
  });
});
