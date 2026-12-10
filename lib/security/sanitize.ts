import sanitizeHtmlLib from "sanitize-html";

/**
 * HTML/CSS sanitization.
 *
 * Any dynamic HTML (admin-authored templates, custom field values) must pass
 * through these helpers before it is rendered. We never render unsanitized
 * HTML with `dangerouslySetInnerHTML`.
 */

const ALLOWED_TAGS = [
  "a",
  "b",
  "blockquote",
  "br",
  "caption",
  "code",
  "col",
  "colgroup",
  "div",
  "em",
  "footer",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "i",
  "img",
  "li",
  "main",
  "ol",
  "p",
  "pre",
  "section",
  "small",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
];

const SAFE_STYLE_PROPERTIES: Record<string, RegExp[]> = {
  color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i, /^rgba\(/i, /^hsl\(/i, /^hsla\(/i, /^[a-z]+$/i],
  "background-color": [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i, /^rgba\(/i, /^hsl\(/i, /^hsla\(/i, /^[a-z]+$/i],
  "font-size": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "font-weight": [/^(normal|bold|bolder|lighter|[1-9]00)$/],
  "font-family": [/^[a-z0-9\s,'"-]+$/i],
  "font-style": [/^(normal|italic|oblique)$/],
  "text-align": [/^(left|right|center|justify)$/],
  "text-decoration": [/^[a-z\s]+$/],
  "text-transform": [/^(none|uppercase|lowercase|capitalize)$/],
  "letter-spacing": [/^-?\d+(\.\d+)?(px|pt|rem|em)$/],
  "line-height": [/^\d+(\.\d+)?(px|pt|rem|em|%)?$/],
  margin: [/^\d+(\.\d+)?(px|pt|rem|em|%)?(\s+\d+(\.\d+)?(px|pt|rem|em|%)?){0,3}$/],
  "margin-top": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "margin-bottom": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "margin-left": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "margin-right": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  padding: [/^\d+(\.\d+)?(px|pt|rem|em|%)?(\s+\d+(\.\d+)?(px|pt|rem|em|%)?){0,3}$/],
  "padding-top": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "padding-bottom": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "padding-left": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "padding-right": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  border: [/^[a-z0-9#.,%\s-]+$/i],
  "border-top": [/^[a-z0-9#.,%\s-]+$/i],
  "border-bottom": [/^[a-z0-9#.,%\s-]+$/i],
  "border-left": [/^[a-z0-9#.,%\s-]+$/i],
  "border-right": [/^[a-z0-9#.,%\s-]+$/i],
  "border-collapse": [/^(collapse|separate)$/],
  "border-color": [/^#[0-9a-f]{3,8}$/i, /^[a-z]+$/i],
  "border-radius": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "border-width": [/^\d+(\.\d+)?(px|pt|rem|em)$/],
  "border-style": [/^(solid|dashed|dotted|none)$/],
  width: [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "min-width": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "max-width": [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  height: [/^\d+(\.\d+)?(px|pt|rem|em|%)$/],
  "vertical-align": [/^(top|middle|bottom|baseline)$/],
  display: [/^(block|inline|inline-block|table|table-row|table-cell|flex|none)$/],
  "white-space": [/^(normal|nowrap|pre|pre-wrap)$/],
  "word-break": [/^(normal|break-all|break-word)$/],
  "page-break-inside": [/^(auto|avoid)$/],
  "break-inside": [/^(auto|avoid)$/],
  opacity: [/^(0|1|0?\.\d+)$/],
};

function isSafeStyleValue(property: string, value: string): boolean {
  const patterns = SAFE_STYLE_PROPERTIES[property];
  if (!patterns) return false;
  if (/url\s*\(|expression\s*\(|javascript:|behavior\s*:|@import|\\/i.test(value)) {
    return false;
  }
  return patterns.some((pattern) => pattern.test(value.trim()));
}

export function sanitizeInlineStyle(style: string): string {
  return style
    .split(";")
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .map((declaration) => {
      const index = declaration.indexOf(":");
      if (index === -1) return null;
      const property = declaration.slice(0, index).trim().toLowerCase();
      const value = declaration.slice(index + 1).trim();
      if (!property || !value) return null;
      if (!isSafeStyleValue(property, value)) return null;
      return `${property}: ${value}`;
    })
    .filter((value): value is string => Boolean(value))
    .join("; ");
}

/**
 * Sanitize a full HTML document/fragment with a strict allowlist.
 */
export function sanitizeHtml(html: string): string {
  const cleaned = sanitizeHtmlLib(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "name", "target", "rel", "style"],
      img: ["src", "alt", "width", "height", "style"],
      "*": ["class", "style", "dir", "title", "align", "valign"],
      table: ["border", "cellpadding", "cellspacing", "width", "style", "class"],
      td: ["colspan", "rowspan", "width", "height", "align", "valign", "style", "class"],
      th: ["colspan", "rowspan", "width", "height", "align", "valign", "style", "class"],
      col: ["span", "width", "style"],
      colgroup: ["span", "width", "style"],
    },
    allowedSchemes: ["https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"] },
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: {
      a: (tagName, attribs) => {
        const target = attribs.target === "_blank" ? "_blank" : undefined;
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(target ? { target, rel: "noopener noreferrer" } : {}),
          },
        };
      },
    },
    exclusiveFilter: (frame) =>
      frame.tag === "a" && !frame.attribs.href && !frame.text.trim(),
    textFilter: (text) => text,
  });

  // Sanitize every inline style attribute after tag filtering.
  return cleaned.replace(/style="([^"]*)"/gi, (_match, style: string) => {
    const safe = sanitizeInlineStyle(style);
    return safe ? `style="${safe}"` : "";
  });
}

/**
 * Sanitize a standalone stylesheet. Blocks @import, url(), expression(),
 * behavior and script vectors, and drops unknown properties.
 */
export function sanitizeCss(css: string): string {
  if (!css) return "";
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const withoutAtRules = withoutComments.replace(/@[^;{]+[;{]/g, "");
  const withoutDangerous = withoutAtRules
    .replace(/url\s*\([^)]*\)/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/behavior\s*:[^;{}]*/gi, "");

  const blocks: string[] = [];
  const ruleRegex = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = ruleRegex.exec(withoutDangerous)) !== null) {
    const selector = match[1].trim();
    const declarations = match[2];
    if (!selector || selector.includes("@") || /<|>/.test(selector)) continue;
    const safeDeclarations = sanitizeInlineStyle(declarations);
    if (!safeDeclarations) continue;
    blocks.push(`${selector} { ${safeDeclarations} }`);
  }
  return blocks.join("\n");
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
