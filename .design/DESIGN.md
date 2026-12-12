# Invoice Studio — proposed design system

## Product and audience

Invoice Studio is an operational workspace for small-company teams creating and reviewing issued invoices. The interface should feel like a careful finance instrument: calm, legible, direct, and efficient. Invoices and currency values are the visual anchor; decoration stays secondary.

## Direction

**The Ledger Desk:** warm paper surfaces, deep ink navigation, emerald reserved for primary action and positive state, amber used sparingly for attention. Keep the existing brand vocabulary; add distinction through a measured serif display face for page titles and clear sans-serif controls and body text. Use tabular numerals for every money/date/count column. Avoid identical oversized cards, gradients, all-caps eyebrows, and ornamental motion.

The UI Pro Max search for an internal finance dashboard favored a dense app shell and fast scanning. Its generated blue palette and Fira Code headings were rejected because they conflict with the repository's established warm, ink, and emerald identity. Its useful recommendations—data density, crisp separators, status labels, and keyboard-first workflows—remain in the proposal.

## Tokens (proposal)

These preserve the current CSS palette and make the intended roles explicit. HSL values are the exact current CSS tokens; hex values are approximate references.

| Token | Current value | Proposed role |
|---|---|---|
| Paper | `hsl(44 27% 96%)` · `#F8F6F0` | Main canvas |
| Surface | `hsl(44 40% 99%)` · `#FEFDF9` | Table and form surfaces |
| Ink | `hsl(214 45% 12%)` · `#111A2C` | Main text |
| Sidebar ink | `hsl(213 50% 10%)` · `#0D1726` | Workspace navigation |
| Emerald | `hsl(163 94% 24%)` · `#047758` | Primary actions and active navigation |
| Border | `hsl(43 18% 85%)` · `#DEDAD2` | Dividers and control boundaries |
| Muted text | `hsl(215 15% 42%)` · `#5B667B` | Secondary copy |
| Amber | `hsl(32 92% 42%)` · `#CD7A08` | Attention only; pair with text/icon |

Dark mode retains semantic roles with the existing dark palette; contrast must be checked independently. Typography proposal: existing Inter for body and controls; a system serif stack (`Iowan Old Style`, `Palatino Linotype`, `Georgia`, serif) only for page-level display headings; tabular numerals for financial data. Do not introduce an external font dependency without verifying build/performance and script coverage.

### Shape and spacing

- Compact dashboard rhythm: 4/8/12/16/24/32px spacing steps; page gutters 20px mobile and 32px desktop.
- One clear page title, then a single action row; avoid repeated decorative eyebrow labels.
- Crisp borders define data regions; use shadow only for overlay elevation, not every card.
- Dense rows remain readable (minimum 48px target for controls; table rows sized by content).
- Breakpoints: preserve all actions at 375px; switch from sidebar to a compact navigation pattern rather than squeezing desktop chrome.

### Motion

Context: productivity SaaS dashboard. Weighting: Emil Kowalski first, Jakub Krehel second. High-frequency filtering and keyboard actions are immediate; user-triggered dialogs and content replacement may use short opacity/transform transitions (roughly 140–200ms) with a clear state change. No scroll reveals or page-load choreography. Reduced motion removes non-essential transitions, and no animation blocks input.

## Gate 1 — invoice list concept

Evidence is a code-based wireframe, not a screenshot: browser attachment was unavailable during Phase 0. The left sketch reflects the current list's header, search, four filter controls/date inputs, table and pagination. The right sketch is the proposed hierarchy; it does not add product capabilities or change filter behavior.

```text
CURRENT STRUCTURE (observed in source)       PROPOSED LEDGER DESK
┌ PageHeader: Invoices + New invoice ┐       ┌ Invoices                 New invoice ┐
│ Search   Status   Customer          │       │ Issued and void invoices          │
│ From date   To date   Clear filters │       ├ Search invoices…   Filters ▾       │
├─────────────────────────────────────┤       │ Active filters: Issued ×  Customer ×│
│ Invoice | Customer | Items | Total   │       ├─────────────────────────────────────┤
│ Status   (responsive horizontal table)│       │ Invoice       Customer     Total     │
│                                     │       │ INV-…         Acme        $…   Issued│
│ Pagination                          │       │ …                                   │
└─────────────────────────────────────┘       ├─────────────────────────────────────┤
                                               │ 10 per page                1  2  Next│
                                               └─────────────────────────────────────┘
```

At desktop widths, keep customer/date/status filters available in a clearly grouped toolbar; the compact “Filters” disclosure is mobile-only if it preserves discoverability and keyboard operation. The proposed active-filter chips mirror existing query parameters. The table keeps invoice number/date, customer, item count, total, and issued/void status; money is right aligned and tabular. On mobile each invoice becomes a keyboard-accessible summary row with number/customer/total/status, with date and item count as secondary details. Empty and error states retain a direct next action and retry path.

### Visual comparison in plain language

- **Before (source-level):** all filters share one flex row that wraps; both date fields are always exposed; the shared table scrolls horizontally on small screens.
- **After (proposal):** keep search and the main action visible; group less-used filters; show chosen filters as removable chips; use a mobile summary row that retains the essential invoice facts without horizontal scrolling.

This proposal does not alter route URLs, API contracts, request fields, status semantics, authorization, or financial calculations. Draft recovery/editing, email delivery, payment, and status expansion remain backend/product decisions.

## Approval gate

The user approved the direction and asked to proceed. Implementation began with the invoice list, followed by the builder, detail/print flow, and shared navigation and motion refinements. This document records the design decisions; see `PROGRESS.md` for shipped code changes and verification limits.
