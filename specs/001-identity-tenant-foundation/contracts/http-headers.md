# Contract: Request Headers and Error Responses

## `Authorization: Bearer <JWT>` (every endpoint except `/api/v1/status`)

Validated by the JwtBearer scheme from `Authentication:Schemes:Bearer` (issuer, audiences, signing keys or Authority metadata). Required claims, read under their JWT names:

| Claim | Required | Notes |
|---|---|---|
| `iss` | yes | Part of the external identity. Development tokens: `dotnet-user-jwts` |
| `sub` | yes | Part of the external identity. Development tokens: the `--name` value |
| `email` | yes | Normalised to lower case. A value that isn't a valid email fails sign-in |
| `name` | no | Display name. Missing or blank → the email's local part |

| Situation | Result |
|---|---|
| No `Authorization` header | 401 |
| Malformed, expired, wrongly signed, or wrong issuer/audience | 401 (`WWW-Authenticate: Bearer error="invalid_token"`), no user created |
| Valid token without `sub` or `email` | 401, no user created |
| Valid | Authenticated; sign-in runs (see [data-model.md](../data-model.md) sign-in transitions) |

Development tokens (signing key in the developer's user secrets, never accepted outside Development):

```bash
dotnet user-jwts create --project src/FrontBuddy.Api --name dev-admin \
  --claim email=admin@frontbuddy.dev --claim "name=Dev Admin" --output token
```

Outside Development, a configured `SigningKeys` entry or the `dotnet-user-jwts` issuer stops startup. Entra External ID: set `Authority` and `ValidAudiences` only.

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
