# Contract: Request Headers and Error Responses

## `X-Dev-User` (Development sign-in only)

Accepted only when `ASPNETCORE_ENVIRONMENT=Development` **and** `Authentication:DevSignIn:Enabled=true`. Otherwise the header is ignored, and the request is anonymous.

```
X-Dev-User: <subject>;<email>;<display name>
```

| Part | Required | Notes |
|---|---|---|
| subject | yes | Becomes the `sub` claim. Issuer is fixed to `https://dev.frontbuddy.local` |
| email | yes | Must be a valid email; normalised to lower case |
| display name | no | Everything after the second `;`. Empty → email local part |

Each part is percent-decoded, so non-ASCII names must be percent-encoded (`Dev%20%D0%90%D0%B4%D0%BC%D1%96%D0%BD`).

| Situation | Result |
|---|---|
| Header missing | 401 |
| Fewer than 2 `;`-separated parts, empty subject, or invalid email | 401, no user created |
| Valid | Authenticated; sign-in runs (see [data-model.md](../data-model.md) sign-in transitions) |

Seeded admin example: `X-Dev-User: dev-admin;admin@frontbuddy.dev;Dev Admin`

## `X-Clinic-Id` (clinic-scoped endpoints)

Required on every endpoint in a route group marked `RequireClinic()`. Ignored everywhere else (including `GET /api/v1/me`). Never read from the body or query string.

```
X-Clinic-Id: <tenant id, Guid>
```

| Situation | Status | Body |
|---|---|---|
| Missing, or not a Guid | 400 | ProblemDetails, code `Tenant.ClinicHeaderInvalid` |
| Unknown clinic, no membership, membership not Active, clinic Inactive/Removed | 403 | The uniform body below, byte-identical for all cases |
| Accessible membership | — | Request proceeds; `ITenantContext` = (TenantId, Role) from the stored membership |

Uniform 403 body (`Content-Type: application/problem+json`, `Cache-Control: no-store`):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.4",
  "title": "Forbidden",
  "status": 403,
  "detail": "The selected clinic is not accessible.",
  "code": "Tenant.ClinicNotAccessible"
}
```

## Error responses (all endpoints)

ProblemDetails (RFC 9457) with an extra `code` property carrying the `Error.Code`. `ErrorType` maps to status in `ResultExtensions` (one place):

| ErrorType | Status |
|---|---|
| Validation | 400 |
| Forbidden | 403 |
| NotFound | 404 |
| Conflict | 409 |
| Failure | 500 |

| Case | Status | code |
|---|---|---|
| No or invalid authentication | 401 | — (empty body from the authentication challenge) |
| User Suspended or Deleted | 403 | `User.NotActive` |
| First sign-in with an email owned by another user | 409 | `User.EmailInUse`, detail "This sign-in can't be linked to an account." (no other-account details) |
