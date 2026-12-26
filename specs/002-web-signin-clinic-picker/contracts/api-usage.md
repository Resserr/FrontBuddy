# Contract: How the web app uses the API

Consumer view of the feature 001 contracts. No API changes. Source of truth: [`get-me.md`](../../001-identity-tenant-foundation/contracts/get-me.md), [`http-headers.md`](../../001-identity-tenant-foundation/contracts/http-headers.md).

## Base URL

Relative `/api/...` only. Development: the Angular dev server proxies `/api` to `http://localhost:5028` (`proxy.conf.json`). Production hosting is out of scope.

## Headers added by the app

| Header | When | Value |
|---|---|---|
| `Authorization` | Every request whose URL starts with `/api/`, if a session exists | `Bearer <accessToken>` |
| `X-Clinic-Id` | Every `/api/` request when a clinic is selected in the tab, except requests marked `NO_CLINIC` (the `/me` call) | Selected `tenantId` |

Never sent: tokens to any other origin; tenant ids in a body or query string.

## `GET /api/v1/me` → session status

Sent with `Authorization`, without `X-Clinic-Id`.

| Response | Status in app | Screen |
|---|---|---|
| 200, `memberships.length ≥ 1` | `ready` | Selection rules ([data-model.md](../data-model.md)) |
| 200, `memberships` empty | `no-clinics` | "No clinic access" (email + sign out) |
| 401 | `signed-out` | Sign-in page, `reason=expired` notice |
| 403, `code: "User.NotActive"` | `inactive` | "Account not active" (sign out) |
| 409, `code: "User.EmailInUse"` | `unlinked` | "This sign-in can't be linked to an account" (sign out) |
| Network error, 0, 5xx, unexpected body or status | `unavailable` | "API unavailable" (Try again, sign out) |

During development sign-in, a 401 from `/me` keeps the developer on the sign-in page with "Token not accepted" instead of the session-ended notice.

## Any other `/api/` call

| Response | App reaction |
|---|---|
| 401 | End session, go to `/sign-in?reason=expired&returnUrl=<current in-app URL>` |
| 403, `code: "Tenant.ClinicNotAccessible"` | Toast "You no longer have access to <clinic>", drop tab selection, reload `/me`, re-apply selection rules |
| 403, any other | Show "No access" in place of the page content; URL unchanged |
| 400, `code: "Tenant.ClinicHeaderInvalid"` | Treated as a bug: generic error toast; not expected because the header is always a membership id |

ProblemDetails bodies are parsed as `unknown` and narrowed; only `code` is read. Nothing from requests or responses is logged.
