# Security model

This document describes the threats Invoice Studio defends against, the controls in place, and the operational responsibilities that remain. It is intended for maintainers and operators, not end users.

## Scope and assets

Protected assets:

- user credentials and session tokens;
- tenant business data (customers, products, invoices);
- per-tenant and platform configuration;
- audit history and administrative actions.

Trust boundaries:

- the browser is untrusted for authorization decisions;
- the reverse proxy is trusted only for client IP/protocol headers when explicitly configured;
- MongoDB and Redis must be reachable only over private networking.

## Authentication

- Passwords are hashed with **Argon2id** (19 MiB, time cost 2, parallelism 1) after an application-wide HMAC-SHA256 **pepper** derived from `PASSWORD_PEPPER`. A database dump alone is insufficient for offline cracking.
- Password policy enforces a minimum length (12+ by default) and rejects obviously weak values.
- Failed logins increment a per-account counter. After the configured threshold the account is locked for the configured window. Responses are enumeration-safe: unknown emails and wrong passwords produce the same outcome.
- Temporary passwords generated during onboarding or resets are shown once, stored only as a hash, and set `mustChangePassword`. The user is forced to change it before using the app.
- Session fixation is avoided by issuing fresh tokens on login.

### Tokens and sessions

- Access tokens are short-lived signed JWTs (default 15 minutes) that include the user id, role, tenant id, and a `sessionId`.
- Refresh tokens are long-lived opaque secrets (default 30 days) backed by a MongoDB session document and cached in Redis.
- Every refresh **rotates** the token within the same session family. Reuse of a rotated token revokes the family.
- Sessions have an **absolute lifetime** (default 7 days) in addition to the sliding refresh lifetime.
- Logout, password change, role change, suspension, and company suspension revoke sessions so stale tokens stop working immediately.
- Cookies are `HttpOnly`, `SameSite=Lax`, scoped to `/`, and `Secure` in production.

## Authorization

- Three roles: **Super Admin**, **Company Admin**, **Company User**.
- Permissions are declared centrally in `lib/config/permissions.ts` and checked by the server on every route. Client-side UI checks are cosmetic.
- Role assignment is constrained: an actor can only assign roles at or below their own level. Company Admins cannot create Super Admins.
- Super Admin safeguards: no self-demotion or self-deactivation, the last active Super Admin cannot be removed, and role changes are audited.
- Admin-only routes verify the role server-side; the proxy redirect is only an optimistic UX shortcut, not an authorization boundary.

### Tenant isolation

- Every tenant-scoped query includes `tenantId` from the authenticated session — never from a client-supplied body or query parameter.
- Looking up a resource that belongs to another tenant returns `404`, not `403`, to avoid leaking existence.
- Super Admins may operate across tenants through explicit admin endpoints; tenant endpoints still scope to the actor's tenant.
- Mongo query-selector injection is mitigated by validating every input with Zod and constructing query filters server-side from typed primitives; user-supplied search terms are regex-escaped. `strictQuery` is enabled so unknown paths are stripped. We intentionally do **not** enable the global `sanitizeFilter` toggle because it rewrites legitimate operators (`$in`, `$regex`, `$gt`, …). Any future endpoint that accepts a raw filter object must wrap it with `mongoose.trusted()` only after validation.

## CSRF

Unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) require:

1. a valid signed double-submit cookie (`is_csrf`);
2. a matching `x-csrf-token` request header;
3. an `Origin` that matches the request host or configured app URL (when present);
4. a `Sec-Fetch-Site` value of `same-origin`, `same-site`, or `none` (when present).

`SameSite=Lax` cookies provide additional defence. Login and refresh also go through this guard.

Logout is an intentional exception: it always clears browser cookies and attempts to revoke the caller's session even when the CSRF token is invalid, so a stale CSRF cookie or datastore outage cannot trap a user in a signed-in browser. A cross-site request can force a sign-out, but cannot access or mutate workspace data.

## Input validation & output encoding

- Every request body, query string, and route parameter is validated with Zod.
- Dynamic form fields are validated against the active form definition using allowlisted validation presets. Arbitrary regular expressions are never executed, and unknown field keys are discarded.
- User-controlled values are rendered through React's escaping. The only `dangerouslySetInnerHTML` usage renders HTML that has passed through the sanitizer.
- Admin-authored invoice templates are rendered with escaped interpolations, then passed through strict HTML and CSS sanitizers as defence in depth. Scripts, event handlers, `javascript:` URLs, `@import`, `url()`, `expression()`, and unsafe style properties are removed.
- Uploaded/external images are restricted to `https:` sources and links to safe schemes.

## Security headers

Set by `proxy.ts`:

- Content-Security-Policy with a per-request nonce and `strict-dynamic`; `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`.
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` disabling camera, microphone, geolocation, payment, and USB.
- `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy`.
- `Strict-Transport-Security` in non-development environments.

## Rate limiting and abuse controls

Redis-backed limiters (`rate-limiter-flexible`) protect:

- login and refresh;
- authenticated reads and mutations (including user onboarding);
- public invoice endpoints;
- template previews and password changes.

Keys are salted and hashed so raw IPs and emails are not stored. **Auth paths fail closed** if Redis is unavailable: requests are rejected rather than allowed without limits. Read paths and caches **fail open** to MongoDB so a Redis outage degrades performance, not availability.

## Audit logging

Security-relevant actions are written to an append-only audit log:

- authentication events (login success/failure, lockout, password change);
- user lifecycle and role changes;
- tenant lifecycle (create, suspend, reactivate);
- invoice issuance and voiding;
- configuration changes.

Audit records include actor, role, tenant, target, IP, user agent, and timestamp. Tenant users see their workspace log; Super Admins see the cross-tenant platform log.

## Secrets and configuration

- `AUTH_SECRET`, `PASSWORD_PEPPER`, and `RATE_LIMIT_SALT` are required in production; the app refuses to start without them.
- Secrets are read from the environment, never committed, and never sent to the client.
- No default or hardcoded credentials exist. The Super Admin is created only from environment-provided values via an idempotent seeder.
- Rotating `AUTH_SECRET` invalidates all tokens (users must sign in again). Rotating `PASSWORD_PEPPER` requires a password reset for every account.

## OWASP Top 10 mapping

| Risk | Mitigation |
| --- | --- |
| A01 Broken access control | Server-side RBAC and tenant scoping on every route; 404 for cross-tenant access; admin safeguards. |
| A02 Cryptographic failures | Argon2id + pepper; signed tokens; `HttpOnly`/`Secure`/`SameSite` cookies; HSTS. |
| A03 Injection | Zod validation; Mongoose strict schemas with server-built filters; regex escaping; HTML/CSS sanitization. |
| A04 Insecure design | Explicit threat model, fail-closed auth, audit trails, least-privilege roles, no client trust. |
| A05 Security misconfiguration | Secure headers, env validation, no default secrets, private datastores. |
| A06 Vulnerable components | Minimal dependency surface; lockfile; `npm audit` in CI. |
| A07 Identification/auth failures | Lockout, enumeration-safe errors, rotating refresh tokens, absolute session lifetime, forced password change. |
| A08 Integrity failures | Immutable audit log; invoice snapshots of settings/template/form; versioned templates. |
| A09 Logging/monitoring failures | Structured logging and append-only audit records with actor/IP context. |
| A10 SSRF | No arbitrary URL fetching; external links restricted to `https`; no server-side preview fetches. |

## Operational checklist

- [ ] Set strong, unique values for `AUTH_SECRET`, `PASSWORD_PEPPER`, and `RATE_LIMIT_SALT`.
- [ ] Serve over HTTPS and keep `COOKIE_SECURE=true` (the default in production).
- [ ] Put MongoDB and Redis on private interfaces; enable Redis auth/TLS as appropriate.
- [ ] Set `TRUST_PROXY_HEADERS=true` only behind a proxy that overwrites forwarding headers.
- [ ] Run `npm run db:sync-indexes` on deploy to create or verify schema indexes. Review any obsolete-index removal as a separate migration; this command does not drop indexes.
- [ ] Seed the Super Admin from environment values, then remove the bootstrap password from the environment if possible.
- [ ] Monitor audit logs and authentication failures.
- [ ] Back up MongoDB; treat Redis as disposable.
- [ ] Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before releasing.

## Known non-goals

- Payments, subscriptions, and paywalls are intentionally absent.
- Email delivery is out of scope; temporary passwords are displayed once to the administrator.
- SCIM/SSO, MFA, and hardware-key support are not implemented and should be added before high-assurance deployments.
