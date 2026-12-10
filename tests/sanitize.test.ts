import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  sanitizeCss,
  sanitizeHtml,
  sanitizeInlineStyle,
} from "@/lib/security/sanitize";

describe("escapeHtml", () => {
  it("escapes every dangerous character", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'quote'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;quote&#39;"
    );
  });
});

describe("sanitizeHtml", () => {
  it("strips script tags and inline event handlers", () => {
    const output = sanitizeHtml(`<p onclick="steal()">Hello</p><script>alert(1)</script>`);
    expect(output).toContain("Hello");
    expect(output).not.toContain("<script");
    expect(output).not.toContain("onclick");
  });

  it("blocks javascript: URLs but keeps https links", () => {
    const output = sanitizeHtml(
      `<a href="javascript:alert(1)">bad</a><a href="https://example.com">good</a>`
    );
    expect(output).not.toContain("javascript:");
    expect(output).toContain("https://example.com");
  });

  it("adds rel=noopener to target=_blank links", () => {
    const output = sanitizeHtml(`<a href="https://example.com" target="_blank">x</a>`);
    expect(output).toContain('rel="noopener noreferrer"');
  });

  it("drops unsafe inline styles", () => {
    const output = sanitizeHtml(
      `<div style="color: #0f172a; background-image: url(https://evil.test/x.png)">x</div>`
    );
    expect(output).toContain("color");
    expect(output).not.toContain("url(");
  });

  it("allows only https images", () => {
    const output = sanitizeHtml(`<img src="http://insecure.test/a.png" alt="a" />`);
    expect(output).not.toContain("http://insecure.test");
  });
});

describe("sanitizeInlineStyle", () => {
  it("keeps safe declarations and removes expressions", () => {
    const output = sanitizeInlineStyle(
      "color: red; width: expression(alert(1)); background: url(x); font-size: 12px"
    );
    expect(output).toContain("color: red");
    expect(output).toContain("font-size: 12px");
    expect(output).not.toContain("expression");
    expect(output).not.toContain("url(");
  });

  it("rejects unknown properties", () => {
    expect(sanitizeInlineStyle("behavior: url(evil.htc)")).toBe("");
  });
});

describe("sanitizeCss", () => {
  it("removes @import, url(), expression and javascript", () => {
    const css = sanitizeCss(
      `@import url("https://evil.test/x.css");
       .a { color: #fff; background: url(https://evil.test/x.png); }
       .b { width: expression(alert(1)); }
       .c { color: javascript:alert(1); }`
    );
    expect(css).not.toContain("@import");
    expect(css).not.toContain("url(");
    expect(css).not.toContain("expression");
    expect(css).not.toContain("javascript");
    expect(css).toContain(".a");
    expect(css).toContain("color");
  });

  it("returns an empty string for whitespace input", () => {
    expect(sanitizeCss("   ")).toBe("");
  });
});
