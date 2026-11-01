# Quickstart: Identity and Tenant Foundation

How to prove the feature works. Contracts: [http-headers.md](contracts/http-headers.md), [get-me.md](contracts/get-me.md). Data: [data-model.md](data-model.md).

## Prerequisites

- .NET SDK 10.0.401 (`global.json`)
- Docker, with local SQL Server running:
  `docker run -d --name frontbuddy-sql -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='<pwd>' -p 1433:1433 mcr.microsoft.com/mssql/server:2025-latest`
- Connection string, set once:
  `dotnet user-secrets set "Database:ConnectionString" "Server=localhost,1433;Database=FrontBuddy;User Id=sa;Password=<pwd>;TrustServerCertificate=True" --project src/FrontBuddy.Api`
  (or the `Database__ConnectionString` env var)
- Development tokens (each command prints a token; paste it into the matching variable in `src/FrontBuddy.Api/FrontBuddy.Api.http`):
  ```bash
  dotnet user-jwts create --project src/FrontBuddy.Api --name dev-admin --claim email=admin@frontbuddy.dev --claim "name=Dev Admin" --output token
  dotnet user-jwts create --project src/FrontBuddy.Api --name dev-new --claim email=new@frontbuddy.dev --claim "name=New Person" --output token
  dotnet user-jwts create --project src/FrontBuddy.Api --name other --claim email=admin@frontbuddy.dev --claim "name=Clash" --output token
  ```
  The first run creates the signing key in your user secrets. Tokens expire after 3 months.

## 1. Build, format, test

```bash
dotnet build FrontBuddy.sln                        # zero warnings
dotnet format FrontBuddy.sln --verify-no-changes
dotnet test --solution FrontBuddy.sln              # no DB needed
```

Expected: all tests pass, including:
- sign-in: create, find, refresh display name, keep email and warn, activate a Created user, reject Suspended/Deleted, email conflict, concurrent-create retry
- "who am I": only accessible memberships, platform role reported, empty list
- clinic access: member OK, InProgress OK; non-member, Inactive/Created membership, Inactive/Removed clinic, unknown clinic → the same error
- middleware: missing or malformed `X-Clinic-Id` → 400; all rejections → byte-identical 403
- bearer tokens: valid dev token → claims mapped (`iss`, `sub`, `email`, `name`); missing, expired, wrong key, wrong audience, not a JWT → 401 and no user; dev-signed token in Production → 401
- startup guard: Production + a `SigningKeys` entry or the `dotnet-user-jwts` issuer → startup throws
- `GET /api/v1/me` (through the test auth handler): anonymous → 401; no email claim → 401; missing name → email local part

## 2. Migration

```bash
dotnet ef migrations list --project src/FrontBuddy.Infrastructure --startup-project src/FrontBuddy.Api
```

Expected: `InitialIdentity` is listed (EF tools run because Api references `Microsoft.EntityFrameworkCore.Design`).

## 3. Run in Development (applies migrations and seeds)

```bash
dotnet run --project src/FrontBuddy.Api           # http://localhost:5028
```

Open `src/FrontBuddy.Api/FrontBuddy.Api.http` and send:

| Request | Expected |
|---|---|
| `GET /api/v1/me` with `{{devAdminToken}}` | 200, `platformRole: "Admin"`, two memberships: Dev Clinic Lviv / Receptionist, Dev Clinic Ternopil / Owner |
| `GET /api/v1/me` without a token | 401 |
| `GET /api/v1/me` with `{{devNewToken}}` (`dev-new`) | 200, `platformRole: "None"`, `memberships: []`. Sending it again creates no second user |
| `GET /api/v1/me` with `{{emailClashToken}}` (`other`, the admin's email) | 409 `User.EmailInUse` |

Restart the API: no duplicate seed rows (check with `SELECT COUNT(*) FROM Users` / `Tenants` / `TenantMemberships`).

## 4. Suspended user and deactivated membership (manual SQL)

```sql
UPDATE Users SET Status = 'Suspended' WHERE Email = 'new@frontbuddy.dev';
```
`GET /api/v1/me` as `dev-new` → 403 `User.NotActive`. Set the status back to `'Active'` → 200.

```sql
UPDATE TenantMemberships SET Status = 'Inactive'
WHERE TenantId = 'c0000000-0000-0000-0000-000000000001';
```
`GET /api/v1/me` as the seeded admin → only Dev Clinic Lviv is listed. Revert with `'Active'`.

Clinic-scoped rejections (403 / 400 on `X-Clinic-Id`) have no endpoint yet. They are verified by the middleware tests in step 1.

## 5. Non-Development guard

```bash
ASPNETCORE_ENVIRONMENT=Production Authentication__Schemes__Bearer__ValidIssuer=dotnet-user-jwts dotnet run --project src/FrontBuddy.Api
```

Expected: startup fails with a configuration error naming `Authentication:Schemes:Bearer:SigningKeys` and the `dotnet-user-jwts` issuer. Without that variable in Production, `/api/v1/me` with `{{devAdminToken}}` → 401 (user secrets, and so the dev key, aren't loaded), and no migration or seed runs.

## 6. Store-level uniqueness (manual SQL)

Each statement must fail with a unique-index violation (error 2601):

```sql
INSERT INTO Users (Id, ExternalIdentity_Issuer, ExternalIdentity_UserId, Email, DisplayName, Status, PlatformRole, CreatedOnUtc)
VALUES (NEWID(), 'dotnet-user-jwts', 'dev-admin', 'x@frontbuddy.dev', 'Dup', 'Active', 'None', SYSUTCDATETIME());   -- UX_Users_ExternalIdentity

INSERT INTO Users (Id, ExternalIdentity_Issuer, ExternalIdentity_UserId, Email, DisplayName, Status, PlatformRole, CreatedOnUtc)
VALUES (NEWID(), 'dotnet-user-jwts', 'someone-else', 'admin@frontbuddy.dev', 'Dup', 'Active', 'None', SYSUTCDATETIME()); -- UX_Users_Email

INSERT INTO TenantMemberships (Id, TenantId, UserId, Role, Status, CreatedOnUtc)
VALUES (NEWID(), 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'Viewer', 'Active', SYSUTCDATETIME()); -- UX_TenantMemberships_TenantId_UserId
```

Then send two `/me` requests in parallel with a token for a brand-new identity (`dotnet user-jwts create --name dev-race --claim email=race@frontbuddy.dev ...`): both return 200 and `SELECT COUNT(*) FROM Users WHERE ExternalIdentity_UserId = '<subject>'` is 1.
