# Invoice Studio UI overhaul progress

## Phase 0 — baseline audit

Status: complete for repository inventory and static review. No application UI code was changed during this phase.

### Environment and verification

- Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3 (`strict: true`), Tailwind CSS 4.3.5, Mongoose 9.13.3.
- App Router. Primary UI journeys are login → workspace dashboard; invoice list → builder → issued invoice → print; customer/product management; settings → invoice form/template; Super Admin → tenant/configuration/audit.
- Existing checks: typecheck pass; lint pass; Vitest pass (70 tests, 10 files); production build pass (44 routes); production dependency audit pass (0 high-severity production findings).
- Visual screenshots and Lighthouse were not captured: no Playwright/Lighthouse executable is installed, and the desktop browser bridge rejected attachment with a network-policy error. Do not treat the code checks as visual verification.
- Repo state at start of this work: 187 tracked files, 13 untracked files, plus ignored `.agents/` and `.env.local`. Existing changes were preserved. Work branch `design/overhaul` created; no files staged or committed. No baseline tag was created because the existing working tree has substantial uncommitted changes and tagging `HEAD` would not represent that baseline.

### Product boundaries found

- Invoice states are `issued` and `void`; issuing recalculates prices, tax, and totals on the server.
- There is no draft, edit, send-email, payment, or overdue workflow. Do not imply or design these as available features. Draft/recovery, edit, and delivery/payment flows require product and backend/API decisions.
- Invoice output uses HTML in a sandboxed iframe and the browser print dialog. There is no deterministic server-side PDF renderer.
- The customer and settings/template workflows exist. Payment gateways, subscriptions, and paywalls are intentionally out of scope.

### Ranked baseline findings

| Priority | Finding | Evidence | Direction |
|---|---|---|---|
| P1 | Builder is a dense client page; no saved draft recovery or edit flow | `app/(dashboard)/invoices/new/page.tsx` | Improve the current issue flow; report persistence/edit as backend product requests. |
| P1 | Print output is browser-generated from HTML, with no PDF output validation | `app/(dashboard)/invoices/[id]/print/page.tsx` | Refine print CSS and validate pages; request a server PDF renderer if exact downloadable files are required. |
| P1 | Only `issued` and `void` states exist; no send, paid, or overdue workflow | `lib/db/models/invoice.ts`, `README.md` | Keep the product honest about supported states. |
| P1 | Invoice detail loads the invoice and its rendered document separately | `app/(dashboard)/invoices/[id]/page.tsx` | Clarify loading/error states; consider API consolidation separately. |
| P2 | Shared table stays horizontally scrollable on mobile | `components/shared/data-table.tsx` | Propose compact responsive rows/cards without removing desktop table semantics. |
| P2 | Global controls use `transition: all` | `app/globals.css:226` | Replace with explicit properties and shared timing. |
| P2 | Both `framer-motion` and `motion` are direct dependencies; helpers appear unused | `package.json`, `components/ui/animated-card.tsx`, `components/ui/animated-list.tsx` | Audit imports and actual bundle before consolidating. |
| P2 | Documented serif display/sans body system differs from current sans-only headings | `AGENTS.md`, `app/layout.tsx`, `app/globals.css` | Reconcile tokens with a restrained editorial finance identity. |
| P2 | Reduced-motion behavior has not been verified in a browser; current selector coverage is uncertain | `app/globals.css`, `app/providers.tsx` | Use short, cause-and-effect motion and verify reduced-motion mode. |
| P2 | Builder contains many fields and up to 100 lines without strong visual grouping | `app/(dashboard)/invoices/new/page.tsx` | Improve grouping and scan order without changing field names or rules. |
| P2 | List has multiple filters and dates, but visual hierarchy has not had browser review | `app/(dashboard)/invoices/page.tsx` | Improve filter grouping and active-filter readability; preserve URL state. |
| P2 | Detail preview and printed output have distinct loading/render paths without parity checks | `app/(dashboard)/invoices/[id]/page.tsx`, `app/(dashboard)/invoices/[id]/print/page.tsx` | Compare the same snapshot across both surfaces. |
| P2 | Template preview has no representative long-content/page-break browser review | `components/settings/template-editor.tsx` | Validate long descriptions, many rows, missing optional fields, and page breaks. |
| P2 | App font setup has only a Latin subset; non-Latin print behavior is unverified | `app/layout.tsx` | Confirm language requirements and fallback before claiming multilingual print support. |
| P3 | Loading, empty, and error components exist but consistency across routes is unverified | `components/shared/query-state.tsx` and dashboard route pages | Normalize composition and review each key journey visually. |
| P3 | No browser journey or visual regression setup is installed | package scripts and `node_modules/.bin` inventory | Add coverage after approval and once browser tooling is available. |

## Phase 1 — applicable skills

Read installed project skills: `web-design-guidelines`, `vercel-react-best-practices`, `vercel-composition-patterns`, `frontend-design`, `ui-ux-pro-max`, `design-motion-principles`, and `vercel-react-view-transitions`.

Applied principles for the proposal: semantic controls, keyboard/focus and form feedback, reduced-motion support, explicit transition properties, server/client boundary awareness, reusable composition, meaningful density, and an intentional product-specific visual direction. The UI Pro Max search recommended a data-dense app shell; its generated blue/Fira Code palette conflicts with the established warm/ink/emerald brand, so those defaults were not adopted.

## Phase 2 — design direction and approval gate

Status: approved by the user. Implementation proceeded in the planned invoice-list-first order.

## Phase 3 — implementation and verification

### P0 invoice workflow

- Invoice list: URL-backed filters, debounced search, removable active-filter chips, distinct empty/no-results/error/loading states, mobile filter disclosure, and mobile invoice summaries. Existing routes, API query names, permission checks, and invoice states are preserved.
- Builder: grouped issue flow, keyboard row operations, product/customer prerequisites, integer quantity validation, 100-line cap, client estimate using shared calculation utilities, server-authoritative final issue, live feedback, and unsaved-navigation warning without browser persistence of invoice data.
- Detail: concurrent invoice/document queries, document/details panels with keyboard-operable tabs, clear retry states, permission-gated void, and consistent amounts from saved invoice values.
- Print: composed document adds print-safe A4 rules, stable table headers, wrapping and image bounds; print is enabled after the sandboxed iframe loads. This remains browser Print / Save as PDF, not a generated PDF file.
- Golden calculation coverage and document composition coverage added. The 76-test suite passes.

### P1/P2 shared experience

- Refined workspace navigation for mobile, with a Radix dialog that provides focus containment and Escape dismissal; preserved permission-aware navigation and tenant separation.
- Applied the approved serif display heading treatment and tabular numeric styling; replaced broad transitions in shared controls with explicit properties and retained reduced-motion rules.
- Shared error/loading patterns, dashboard shell, settings pages, and login have related visual refinements in the working tree. Review through the final diff before staging because the worktree contained earlier uncommitted engineering changes when this mission began.
- Customer and product lists now distinguish initial load errors from true empty states. The shared data table holds its final structure with row skeletons during loading.

### Current checks and outstanding verification

- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm test`: pass, 76 tests across 11 files.
- `npm run build`: pass; optimized build generated all 44 routes.
- `git diff --check` reports only an existing trailing blank line in the pre-existing `AGENTS.md` modification; do not rewrite that file as part of this UI pass without reviewing its prior work.
- Browser screenshots, interaction checks, console inspection, PDF print validation, and Lighthouse remain unavailable: the browser attachment is blocked by desktop network policy and no local Playwright/Lighthouse executable was found. Do not claim visual QA is complete.
- No realistic local seed dataset was created. The existing seed script provisions platform defaults/admin only; never point a demo seed at the current or production database.
- Do not create commits or a baseline tag over the existing dirty worktree. No files have been staged.

### Backend/product follow-up requests

- Add a secure draft/recovery API before offering persistent draft recovery or edit workflows.
- Add an authoritative server PDF renderer and output tests if reproducible PDF downloads are required.
- Define invoice delivery, payment recording, and paid/overdue state transitions before showing those workflows.
- Confirm required scripts/font support before claiming non-Latin typography coverage.


- Final production build completed successfully after the shared table and recovery-state changes; 44 routes generated.
