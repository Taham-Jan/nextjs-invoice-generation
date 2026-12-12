# Invoice Studio

A production-minded, multi-tenant invoice SaaS built on Next.js (App Router). Each company gets an isolated workspace with its own users, customers, products, invoices, configuration, form designer, and invoice template. A separate Super Admin console governs companies and platform-wide defaults.

There are no payment gateways, subscriptions, or paywalls — billing is intentionally out of scope so it can be added later without fighting the tenancy model.

## Highlights

- **Secure authentication** — email + password, Argon2id hashing with an application-wide pepper, short-lived signed access tokens, rotating refresh tokens, and revocable server-side sessions stored in MongoDB with a Redis cache.
- **Server-enforced RBAC** — Super Admin, Company Admin, and Company User. Hiding a button is cosmetic; every API route checks permissions and tenant scope.
- **Strict tenant isolation** — every business query is scoped by `tenantId`. Cross-tenant access returns `404`, never leaked existence.
- **Super Admin control plane** — create, search, edit, suspend, and reactivate companies; provision the first company admin with a one-time temporary password; review a cross-tenant audit log.
- **Dynamic configuration** — platform defaults plus per-company overrides for branding, regional/currency, tax, invoice numbering, and defaults. Invoices snapshot the resolved settings and template they were issued with.
- **Configurable forms & templates** — visual form designer (sections, labels, ordering, visibility, validation presets) and an HTML invoice template editor with live preview. All rendered HTML/CSS is sanitized.
- **Defensible security posture** — Zod validation, CSRF double-submit protection, secure headers, rate limiting, audit logging, login lockout, and no client-trusted authorization.
- **Polished UI** — "Ink & Emerald" design system, responsive navigation, accessible components, reduced-motion support, and explicit loading/empty/error/success states.

## Quick start

Requirements: Node.js 20.19+ (or 22+), MongoDB 7, and Redis 7.

```bash
# 1. Install dependencies
npm install

# 2. Start MongoDB + Redis locally
docker compose up -d

# 3. Create your environment file
cp .env.example .env.local
# Then set AUTH_SECRET, PASSWORD_PEPPER, RATE_LIMIT_SALT, and SUPER_ADMIN_*
# (see "Environment" below)

# 4. Seed platform defaults + the first Super Admin
npm run db:seed

# 5. Run the app
npm run dev
```

Open `http://localhost:3000` and sign in with the Super Admin email/password from `.env.local`.

> The Super Admin seeder is idempotent: it never overwrites an existing account and refuses to escalate a non-Super-Admin account that happens to share the email.

## Environment

Copy `.env.example` to `.env.local`. Never commit real secrets.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (source of truth). |
| `REDIS_URL` | Direct TCP Redis URL (no HTTP adapter). |
| `REDIS_PREFIX`, `REDIS_DB`, `REDIS_RATE_LIMIT_DB` | Redis key namespace and database selection. |
| `REDIS_TLS` | Enable TLS for Redis when required. |
| `AUTH_SECRET` | Signs access/refresh tokens and CSRF cookies (32+ chars). **Required in production.** |
| `PASSWORD_PEPPER` | HMAC pepper applied before Argon2id hashing (16+ chars). **Required in production.** |
| `RATE_LIMIT_SALT` | Salt for hashing rate-limit keys (8+ chars). **Required in production.** |
| `ACCESS_TOKEN_TTL_SECONDS` | Access token lifetime (default 900). |
| `REFRESH_TOKEN_TTL_SECONDS` | Refresh token lifetime (default 30 days). |
| `SESSION_ABSOLUTE_TTL_SECONDS` | Absolute session lifetime (default 7 days). |
| `COOKIE_SECURE` | Force the `Secure` flag in development; production always sets it. |
| `TRUST_PROXY_HEADERS` | Trust `X-Forwarded-For`; only enable behind a trusted proxy. |
| `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` / `SUPER_ADMIN_NAME` | Bootstrap credentials for `npm run seed:super-admin`. |
| `NEXT_PUBLIC_APP_NAME` / `NEXT_PUBLIC_APP_URL` | Public branding and base URL. |
| `LOG_LEVEL` | `info`, `debug`, etc. |

Generate strong secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server (Turbopack). |
| `npm run build` | Production build. |
| `npm start` | Run the production build. |
| `npm run lint` | ESLint. |
| `npm run typecheck` | TypeScript, no emit. |
| `npm test` | Vitest unit tests. |
| `npm run check` | Lint + typecheck. |
| `npm run db:seed` | Seed platform settings, default form/template, and Super Admin. |
| `npm run seed:super-admin` | Seed only the Super Admin (idempotent). |
| `npm run db:reset` | **Destructive.** Drops the database. Requires `CONFIRM_DB_RESET=yes` and refuses to run when `NODE_ENV=production`. |
| `npm run db:sync-indexes` | Create or verify schema indexes without dropping existing indexes. |

## Roles & permissions

| Capability | Super Admin | Company Admin | Company User |
| --- | :---: | :---: | :---: |
| Manage companies / platform settings | ✓ | — | — |
| View platform audit log | ✓ | — | — |
| Manage users in a company | ✓ | ✓ | — |
| Configure company settings, forms, templates | ✓ | ✓ | — |
| Void invoices | ✓ | ✓ | — |
| Create invoices, customers, products¹ | ✓ | ✓ | create invoices |
| Read invoices / settings | ✓ | ✓ | ✓ |

¹ Company Users can read customers/products and create invoices, but cannot mutate the customer or product catalogue.

Users can only assign roles at or below their own level: Company Admins cannot create Super Admins. Server-side checks are authoritative; the UI reflects but does not enforce them.

## Architecture

```
app/
  (dashboard)/           Authenticated workspace UI
    admin/               Super Admin console (companies, platform audit)
    invoices/            List, create, detail, print
    customers/ products/
    settings/            Settings, form designer, template editor
    users/ audit/
  api/                   Route handlers (auth, admin, tenant data, public invoices)
  login/ change-password/
components/
  layout/ shared/ settings/ providers/ ui/
lib/
  auth/                  Tokens, sessions, passwords, CSRF
  config/                Permissions, settings schemas, form/template definitions
  db/                    Mongoose connection and models
  redis/                 Client, versioned cache, rate limiting, locks
  services/              Business logic (tenant-scoped)
  validations/           Zod request schemas
  security/              Sanitization and header helpers
```

### Data model

- **Tenant** — a company workspace (previously "Company").
- **Customer** — the bill-to party for a tenant's invoices.
- **User** — belongs to a tenant, except Super Admins (`tenantId: null`).
- **Session** — server-side refresh session with rotation/revocation.
- **Invoice** — snapshots resolved settings, template, and form definition at issue time.

Invoice lifecycle is deliberately simple: `issued` and `void`. There is no payment state.

### Redis usage & failure policy

MongoDB is the source of truth. Redis accelerates and protects:

- rate-limit counters (auth, mutations, public endpoints);
- session cache and revocation markers;
- versioned configuration caches (settings, form, template);
- short-lived locks and idempotency keys.

Failure policy:

- **Fail closed** for authentication, refresh, and high-value mutations (if Redis is unavailable, reject rather than weaken limits).
- **Fail open** for reads/caches (fall back to MongoDB and continue).

### Security model

See [docs/SECURITY.md](docs/SECURITY.md) for the full threat model and controls. In short:

- Argon2id + pepper, per-login lockout, and forced password change for generated temporary passwords.
- Access tokens carry a session id and are verified on every request; refresh rotation reuses the same session family and revokes on reuse.
- CSRF uses a signed double-submit cookie plus `Origin` / `Sec-Fetch-Site` checks on unsafe methods.
- Signed cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` when enabled.
- All dynamic HTML and CSS passes through strict allowlist sanitization before rendering.
- Audit logs record security-relevant actions and are append-only.

## Configuration

### Platform settings

Super Admins edit platform defaults at **Admin → Settings**: general/legal details, branding, regional/currency, tax, invoice numbering, and security policy. These become the defaults for every company.

### Company overrides

Company Admins edit overridable sections at **Settings**. Security policy is platform-controlled and cannot be weakened by a tenant. Branding, currency, tax label/rate, numbering, due days, and invoice defaults can be overridden.

Invoices snapshot resolved settings at creation, so later configuration changes do not retroactively alter issued documents.

### Forms

The form designer at **Settings → Forms** controls sections, labels, ordering, visibility, required flags, and validation presets for invoice custom fields. Only safe presets (email, phone, URL, tax id, alphanumeric, etc.) are supported — arbitrary regular expressions are never executed. Unknown field keys are stripped server-side.

### Templates

The template editor at **Settings → Templates** edits HTML and CSS with live preview. The template engine supports `{{path}}`, `{{#if path}}...{{/if}}`, and `{{#items}}...{{/items}}`; interpolated values are HTML-escaped, and the final document is sanitized again before use.

## Printing invoices

Invoices render as A4-friendly HTML. Use the browser's print dialog and choose "Save as PDF". No external conversion service is required.

Public invoice links are disabled by default and can be enabled per company by a Company Admin.

## Testing

```bash
npm test          # unit tests
npm run lint
npm run typecheck
npm run build
```

The test suite covers invoice calculations, permission matrices, sanitization, template rendering/escaping, settings resolution/inheritance, and custom-field validation.

## Deployment notes

- Run `npm run build` then `npm start` behind HTTPS.
- Set `AUTH_SECRET`, `PASSWORD_PEPPER`, and `RATE_LIMIT_SALT`; the app refuses to start in production without them.
- Set `COOKIE_SECURE=true` and `TRUST_PROXY_HEADERS=true` only when a trusted reverse proxy terminates TLS and overwrites forwarding headers.
- Run MongoDB and Redis 7 on private network interfaces. Never expose Redis publicly; use authentication and TLS where required.
- Run `npm run db:sync-indexes` during deployment to create or verify schema indexes. Removing obsolete indexes requires a separately reviewed migration; this command never drops them.
- Seed the Super Admin with `npm run seed:super-admin` (or `npm run db:seed` for a fresh install).
