# Engineering audit

Date: 2026-12-12
Scope: full application (auth, API, tenancy, money math, dates, document pipeline, UI, tests, build).
Baseline: working tree on top of `b614c67` (all changes uncommitted).

Severity: **P0** exploitable/data-loss, **P1** financial or security correctness, **P2** reliability/scale, **P3** polish.

## Summary

No P0 issue was found. The working tree already contains fixes for money rounding, calendar dates, rate-limit keying, and invoice viewer accessibility. This continuation added atomic Redis reservations for invoice idempotency and a conditional database transition for refresh rotation; both have regression tests, with real datastore concurrency testing still needed before release.

## P0 — critical

None identified. Reviewed and considered sound:

- Session resolution re-validates user/tenant status and token version (`lib/auth/session-service.ts`, `lib/auth/context.ts`).
- Every tenant route scopes by `principal.tenantId`; cross-tenant reads return 404.
- Role assignment is bounded by `assignableRoles`; last-super-admin and self-demotion guards exist.
- CSRF uses a signed double-submit cookie plus Origin and `Sec-Fetch-Site` checks.
- Public invoice links require a 24-byte token, `issued` status, active tenant, and public links enabled.
- Admin-authored HTML/CSS passes through the sanitizer before rendering.

## P1 — high (fixed in this change)

| # | Problem | File | Root cause | Fix | Verification |
|---|---------|------|-----------|-----|--------------|
| 1 | Monetary rounding dropped cents (`1.005 → 1.00`) | `lib/utils/currency.ts` | `Math.round(value * 100)` exposes binary representation error | Round via decimal-string shift, half away from zero | `tests/money-format.test.ts` |
| 2 | Line net + tax could differ from printed line total by 0.01 | `lib/services/calculation-service.ts` | Tax computed on unrounded net; components rounded separately | Round net first, derive tax from it, total = net + tax | `tests/calculation.test.ts` |
| 3 | Date-only input parsed inconsistently and impossible dates rolled over | `lib/utils/date.ts`, `lib/utils/format.ts` | DMY parsed locally, ISO parsed as UTC; `new Date(y,m,d)` normalizes overflow | One UTC calendar-date parser with component validation; UTC formatter for calendar dates, local formatter for instants | `tests/date.test.ts` |
| 4 | Invoice list filters could send `Invalid Date` to Mongo; `endDate` excluded same-day invoices | `app/api/invoices/route.ts` | Raw `new Date(query)`; inclusive `$lte` on start-of-day | Validate filter dates (400), extend end date to `23:59:59.999Z`, reject inverted ranges | typecheck + manual API review |
| 5 | Rate limits bypassable by varying the query string | `lib/api/guard.ts` | Limiter key used `request.url` (includes query) | Key on user + method + pathname | code review |
| 6 | Public invoice limiter keyed by token/path | `app/api/public/invoices/[token]/route.ts` | Each token minted a new bucket | Key by client IP | code review |
| 7 | Amount-in-words could emit “One Hundred Paisa” | `lib/utils/currency.ts` | Fraction from float subtraction; no carry into the unit | Derive whole/minor units from rounded cents | `tests/money-format.test.ts` |
| 8 | Dashboard month boundaries used server local time; sums returned float noise | `lib/db/repositories/invoice-repository.ts` | `setMonth/setDate` local; raw aggregate sums | UTC boundaries; round totals to 2dp | typecheck |
| 9 | Table rows navigated by mouse only | `components/shared/data-table.tsx` | Row `onClick` with no keyboard/focus handling | `tabIndex`, Enter/Space handler, focus ring | build + lint |

## P1 — high (addressed; integration verification remains)

1. **Refresh rotation can race.** `rotateSession` now conditionally marks the source session rotated only while its token is still active. A concurrent loser deletes its unused replacement and revokes the session family as token reuse (`lib/auth/session-service.ts`). A concurrent mocked-model regression test passes; run the same scenario against disposable Mongo/Redis before release.

## P2 — medium (open)

1. **Idempotency storage is Redis-backed.** Invoice POST requests now reserve keys atomically, replay completed JSON responses, reject a key reused with a different body, and return a conflict while a matching request is still processing (`lib/api/idempotency.ts`). Redis reservation is not a durable substitute for a database idempotency record if Redis loses acknowledged writes during an outage.
2. **Invoice number gaps.** A number is allocated before `Invoice.create`; a later failure leaves a gap (`lib/services/invoice-service.ts`). This is normal for legal numbering but should be documented as intentional and monitored.
3. **Void is not idempotent.** A retried void returns “already void” rather than the original result (`lib/services/invoice-service.ts`). Acceptable UX, not replay-safe.
4. **Invoice search is an unanchored regex** over `formattedNumber` and customer name (`lib/db/repositories/invoice-repository.ts`). Fine at current scale; add a text index or prefix index before large volumes.
5. **Date filters now persist in the URL.** `/invoices` exposes inclusive start/end date controls, validates inverted ranges before fetching, and keeps search/status/customer/date/page filters shareable.
6. **Logout CSRF exception.** Logout still allows a cross-site request to force the current browser to sign out. This cannot expose or mutate workspace data; the exception and its user-visible impact are now documented (`docs/SECURITY.md`).

## P3 — low (open)

1. Legacy `formatCurrency` / `formatCurrencyWithCommas` duplicate `Intl`-based formatting in `lib/utils/format.ts`; consolidate.
2. The shared input styles now transition colors explicitly. Global `p { margin-bottom }` in `app/globals.css` still forces `mb-0` patches on labels and table cells; scope the reset to prose blocks only.
3. Prettier expects LF while the checkout is CRLF, so `format:check` reports pre-existing noise. Normalize line endings once, separately from feature work.
4. `skills-lock.json` is untracked (`.agents/` is ignored). Decide whether the lockfile belongs in version control for reproducible skill installs.
5. Template preview sample dates use the UTC day; harmless for a preview, but note it if previews must match the viewer timezone.

## Verification performed

- `npm run typecheck` — pass after idempotency and refresh-rotation changes
- `npm run lint` — pass after idempotency and refresh-rotation changes
- `npm test` — 70 tests, 10 files, pass after changes
- `npm run build` — pass after changes, 44 routes (including `/invoices`, `/invoices/[id]`, `/invoices/[id]/print`)
- `npm audit --omit=dev --audit-level=high` — pass; 0 production dependency vulnerabilities reported
- Browser visual verification — not completed; the computer-use browser attachment was blocked by the desktop client's network policy.

## Recommended next steps (ordered)

1. Verify refresh-token concurrency against disposable Mongo/Redis; the conditional-write fix currently has mocked-model regression coverage.
2. Add API-level tests for invoice creation (tenant isolation, idempotency, rounding end-to-end).
3. Complete a visual pass and add a lightweight end-to-end smoke test (login → create tenant/customer/product/invoice → view → print) in CI.
4. Scope the global paragraph reset, then remove `mb-0` patches.
