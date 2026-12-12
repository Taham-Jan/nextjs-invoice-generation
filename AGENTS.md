<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project: Invoice Studio

Multi-tenant invoice SaaS on Next.js App Router. A Super Admin controls companies and platform defaults; each company workspace has isolated users, customers, products, invoices, settings, form definitions, and invoice templates. Payments/subscriptions are intentionally out of scope.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript strict.
- MongoDB via Mongoose; Redis for sessions cache, rate limits, and idempotency.
- Zod at every trust boundary, `jose` JWTs, Argon2id + pepper passwords, `sanitize-html`.
- Tailwind CSS v4, Radix primitives, TanStack Query, React Hook Form.

## Repository map

- `app/(dashboard)/` — authenticated shell and tenant pages (`/invoices`, `/customers`, `/products`, `/users`, `/settings`, `/audit`); platform pages live under `/admin`.
- `app/api/` — route handlers. They are thin: validate, authorize, call a service, audit, respond.
- `lib/api/guard.ts` — `createApiHandler` (auth, RBAC, CSRF, rate limit, idempotency) and `createPublicHandler`.
- `lib/services/` — business logic (invoice creation, numbering, settings, templates, rendering, users).
- `lib/db/models/` + `lib/db/repositories/` — schemas/indexes and tenant-scoped queries.
- `lib/auth/` — JWT, sessions, cookies/CSRF, password hashing, principal resolution.
- `lib/utils/` — money, dates, formatting, document composition.
- `components/` — layout, shared UI, and Radix-based primitives.
- `tests/` — Vitest unit tests. `scripts/` — seed, reset, index sync.

## Architecture rules

- **Server is authoritative.** Never trust client totals, line prices, roles, tenant IDs, or invoice numbers. Services recompute money from stored products/settings.
- Keep layering: route → guard → service → repository/model. Do not query models directly from page components.
- Every tenant query filters by the authenticated `tenantId`. Never take `tenantId` from a request body/query for tenant routes. Cross-tenant lookups return 404.
- Use the `createApiHandler` guard for authenticated routes; add `permission`, `tenantRequired`, `rateLimit`, and `idempotent` deliberately.
- Mutations write an audit record via `writeAudit`; audit failure must never break the operation.
- New unsafe endpoints need CSRF protection (automatic via the guard) and a rate limiter.
- Prefer soft state transitions (void) over destructive deletes for financial records.

## Money rules

- All amounts are 2-decimal numbers in the tenant currency.
- Use `roundToDecimals` from `lib/utils/currency.ts`; never use raw `Math.round(value * 100) / 100`.
- Compute a line as: round net (`qty × rate`), tax on the rounded net, then total = net + tax. Totals are sums of rounded lines, rounded again.
- Prices and tax rates come from stored products/settings, not the request body. Line quantity is the only client-supplied money input.
- Format for display with `formatMoney`/`formatMoneyWithSymbol`; store/compare numbers.
- Amount-in-words must be derived from rounded minor units.

## Date rules

- Invoice and due dates are calendar dates: parse with `parseDateInput`, store at UTC midnight, and render with `formatCalendarDate` (`dateOnly` from `useFormat`).
- Timestamps (`createdAt`, `voidedAt`, audit times) are instants: render with `formatDateForSettings` (`date` from `useFormat`).
- Validate calendar dates (reject `31/02`); never let `Date` normalize overflow silently.
- Inclusive date filters extend the end date with `endOfDayUtc`.

## Database conventions

- Every tenant-owned model carries `tenantId` and a compound index beginning with it.
- Invoice numbers are allocated from the `Counter` collection and protected by the unique index `{ tenantId, numberPeriod, invoiceNumber }`.
- Invoices snapshot customer, settings, form, and template at issue time so later edits do not rewrite history.
- `strictQuery` is enabled; build filters from typed values, escape regex, and never pass client objects as Mongo filters.
- Run `npm run db:sync-indexes` after changing indexes. Do not run destructive migrations against production data.

## Security

- RBAC lives in `lib/config/permissions.ts`; client checks are cosmetic.
- Access tokens are short-lived JWTs; refresh tokens rotate per session family and reuse revokes the family.
- Cookies are `HttpOnly` (except the signed CSRF cookie), `SameSite=Lax`, `Secure` in production.
- Rate-limit keys must not include user-controlled query strings; key on user/IP + method + path.
- Render dynamic HTML only after `sanitize-html`; the invoice viewer uses a sandboxed `srcDoc` iframe.
- Keep secrets in env only. `AUTH_SECRET`, `PASSWORD_PEPPER`, `RATE_LIMIT_SALT` are required in production.
- See `docs/SECURITY.md` for the threat model and `docs/AUDIT.md` for known gaps.

## Design system

- Established visual language: warm off-white canvas, deep ink sidebar/nav, emerald accents, serif display headings paired with a clean sans body, mono numerals for money.
- Reuse `PageHeader`, `DataTable`, `EmptyState`, `QueryState`, `StatusBadge`, `Field`, `Button`, `Dialog`, and the Radix primitives instead of inventing new patterns.
- Keep dark mode working; use semantic tokens (`bg-card`, `text-muted-foreground`, `border`) rather than raw colors.
- Tables are responsive and horizontally scrollable; clickable rows must remain keyboard-accessible (Enter/Space + focus ring).
- Every icon-only button needs `aria-label`; form controls need a label; keep the skip link and `#main-content` target.
- Reserve layout space for loading states to avoid shift; use skeletons that match the final composition.

## Testing and verification

Before calling work done, run:

```
npm run typecheck
npm run lint
npm test
npm run build
```

- Add Vitest coverage for money, dates, permissions, validation, sanitization, and template rendering changes.
- For UI changes, verify the affected route in the browser (console clean, no hydration warnings, no unexpected HTTP errors) and check loading/error/empty states.
- Do not suppress errors or weaken validation to make a check pass.

## Skills

Project guidance in `.agents/skills/` (git-ignored tooling) must be read before applying it. Relevant skills: `web-design-guidelines`, `vercel-react-best-practices`, `vercel-composition-patterns`, `frontend-design`. Read the bundled reference files they point to; do not assume their contents.

