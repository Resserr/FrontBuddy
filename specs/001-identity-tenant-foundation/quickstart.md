# Quickstart: Identity and Tenant Foundation

How to prove the feature works. Contracts: [http-headers.md](contracts/http-headers.md), [get-me.md](contracts/get-me.md). Data: [data-model.md](data-model.md).

## Prerequisites

- .NET SDK 10.0.401 (`global.json`)
- Docker, with local SQL Server running:
  `docker run -d --name frontbuddy-sql -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='<pwd>' -p 1433:1433 mcr.microsoft.com/mssql/server:2025-latest`
- Connection string, set once:
  `dotnet user-secrets set "Database:ConnectionString" "Server=localhost,1433;Database=FrontBuddy;User Id=sa;Password=<pwd>;TrustServerCertificate=True" --project src/FrontBuddy.Api`
  (or the `Database__ConnectionString` env var)

## 1. Build, format, test

```bash
dotnet build FrontBuddy.sln                        # zero warnings
dotnet format FrontBuddy.sln --verify-no-changes
dotnet test FrontBuddy.sln                         # no DB needed
```

Expected: all tests pass, including:
- sign-in: create, find, refresh display name, keep email and warn, activate a Created user, reject Suspended/Deleted, email conflict, concurrent-create retry
- "who am I": only accessible memberships, platform role reported, empty list
- clinic access: member OK, InProgress OK; non-member, Inactive/Created membership, Inactive/Removed clinic, unknown clinic → the same error
- middleware: missing or malformed `X-Clinic-Id` → 400; all rejections → byte-identical 403
- dev header: missing/malformed → 401; disabled → header ignored
- startup guard: Production + `DevSignIn:Enabled=true` → startup throws
- `GET /api/v1/me` without auth → 401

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
| `GET /api/v1/me` with the seeded `X-Dev-User` | 200, `platformRole: "Admin"`, two memberships: Dev Clinic Lviv / Receptionist, Dev Clinic Ternopil / Owner |
| `GET /api/v1/me` without `X-Dev-User` | 401 |
| `GET /api/v1/me` with a new identity, e.g. `X-Dev-User: dev-new;new@frontbuddy.dev;New Person` | 200, `platformRole: "None"`, `memberships: []`. Sending it again creates no second user |
| `GET /api/v1/me` with `X-Dev-User: other;admin@frontbuddy.dev;Clash` | 409 `User.EmailInUse` |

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
ASPNETCORE_ENVIRONMENT=Production Authentication__DevSignIn__Enabled=true dotnet run --project src/FrontBuddy.Api
```

Expected: startup fails with a configuration error naming `Authentication:DevSignIn:Enabled`. With the flag off in Production, `/api/v1/me` with `X-Dev-User` → 401, no migration or seed runs.
