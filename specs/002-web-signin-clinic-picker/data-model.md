# Data Model: Web App Sign-in and Clinic Selection

Client-side only. No database or API schema changes. Types live in `src/FrontBuddy.UI/src/app/core/`.

## AuthSession (`core/auth/auth-session.model.ts`)

Held by `AuthProvider` (research R1).

| Field | Type | Notes |
|---|---|---|
| accessToken | string | Bearer token. Dev: the pasted `user-jwts` token |
| expiresAt | number \| null | Epoch ms from the JWT `exp` claim, read without verification; null if absent |

States: none → active (sign-in) → none (sign-out, `expire()` on 401, or `expiresAt` passed at startup).

Validation: a pasted dev token is trimmed; empty or not three base64url segments → rejected before any API call (`dev.signIn.errors.malformed`). A well-formed token becomes a session only after `/me` succeeds.

## CurrentUser (`core/session/current-user.model.ts`)

Mapped 1:1 from `GET /api/v1/me` ([contracts/api-usage.md](contracts/api-usage.md)). Memory only, never stored.

| Field | Type | Source |
|---|---|---|
| id | string (Guid) | `id` |
| email | string | `email`, shown on picker and "No clinic access" only |
| displayName | string | `displayName` |
| isPlatformAdmin | boolean | `platformRole === 'Admin'` |
| memberships | ClinicMembership[] | `memberships`, order kept as returned (sorted by name server-side) |

Derived: `initials` (research R10), `firstName` (first word of `displayName`).

## ClinicMembership

| Field | Type | Source |
|---|---|---|
| tenantId | string (Guid) | `memberships[].tenantId`; the value sent as `X-Clinic-Id` |
| name | string | `memberships[].tenantName` |
| role | `MembershipRole` (`owner` \| `administrator` \| `receptionist` \| `viewer`) | `memberships[].role`, lower-cased to match the existing `shell-state.model.ts` type |

Derived: `initials`. Unknown role strings from the API → the membership is dropped and a console warning with no data is logged (forward compatibility, fails closed).

## Session status (`SessionService.status`)

```text
signed-out ──sign-in──▶ loading ──/me 200, ≥1 clinic──▶ ready
                          │  ├─ /me 200, 0 clinics ──▶ no-clinics
                          │  ├─ /me 403 User.NotActive ──▶ inactive
                          │  ├─ /me 409 User.EmailInUse ──▶ unlinked
                          │  ├─ /me 401 ──▶ signed-out (session-ended notice)
                          │  └─ network error / 5xx / other ──▶ unavailable ──Try again──▶ loading
ready ──403 Tenant.ClinicNotAccessible──▶ loading (clinicLost)
any ──sign-out──▶ signed-out
```

`ready` is split by selection: `selectedClinic` null → picker; set → work area.

## Selected clinic (per tab)

- `sessionStorage['fb.clinic.selected']` = tenant id string.
- Valid only if it equals a `tenantId` in the current `memberships`; otherwise removed.

## Last used clinic (per browser, per user)

- `localStorage['fb.clinic.lastUsed']` = JSON `{ "userId": "<Guid>", "tenantId": "<Guid>" }`.
- Written on every `selectClinic`. Never removed on sign-out (guarded by `userId`). Invalid JSON or shape → ignored and removed.

## Selection rules (applied after every successful `/me` load)

1. 0 memberships → status `no-clinics`.
2. Tab has a selected id that is in `memberships` → keep it.
3. Otherwise, exactly 1 membership → select it.
4. Otherwise, `lastUsed.userId === user.id` and `lastUsed.tenantId` is in `memberships` → select it. (Reached only when the tab has no valid selection: a new sign-in or a new tab, clarifications 1 and 5.)
5. Otherwise → picker (no selection).

On the picker, the card whose `tenantId` equals `lastUsed.tenantId` (same user) shows the "Last used" tag.

## Shell state changes (`core/shell/shell-state.model.ts`, `shell-state.service.ts`)

| Change | Reason |
|---|---|
| `ShellClinic.city` → optional | `/me` has no city (R9) |
| `botMode: BotMode \| null`, default `null` | Hide test/live UI without data (FR-015) |
| `connection: ConnectionState \| null`, default `null` | Same |
| `resetClinicScoped()` | Sets counts, urgent and bot/connection to neutral on clinic switch and sign-out (R8) |
