# Implementation Plan: Identity and Tenant Foundation

**Branch**: `001-identity-tenant-foundation` | **Date**: 2026-10-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-identity-tenant-foundation/spec.md`

## Summary

Persist `Tenant`, `User` (with new `PlatformRole`) and `TenantMembership` through the first EF Core migration, with unique indexes on external identity, email and (tenant, user). Authenticate with the built-in JwtBearer scheme: in Development tokens come from `dotnet user-jwts`, and later Entra External ID only changes configuration (Authority, audience). A startup guard keeps development signing keys out of every other environment. After authentication, one middleware dispatches a `SignInCommand` (find or create the user, refresh the display name, activate a Created user, reject Suspended/Deleted users) and fills a scoped `ICurrentUser`. A second middleware, applied to clinic-scoped route groups only, reads `X-Clinic-Id`, dispatches a `ResolveClinicAccessQuery` and fills a scoped `ITenantContext`, returning one uniform 403 on any rejection. `GET /api/v1/me` is a query over the current user and their accessible memberships. In Development the API applies migrations and seeds a fixed dataset at startup. A `.http` file carries token variables for the seeded identity and the commands that regenerate them.

## Technical Context

**Language/Version**: C# / .NET 10 (SDK 10.0.401, pinned in `global.json`)

**Primary Dependencies**: ASP.NET Core minimal APIs, MediatR 14.2.0, EF Core 10.0.12 (SqlServer). New: `Microsoft.EntityFrameworkCore.Design` 10.0.12 and `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.12 referenced from `FrontBuddy.Api`. Test only: xunit.v3, Microsoft.NET.Test.Sdk, xunit.runner.visualstudio, Microsoft.AspNetCore.Mvc.Testing 10.0.12, Microsoft.Extensions.TimeProvider.Testing (see [research.md](research.md) R10)

**Storage**: SQL Server 2025 locally (Docker), Azure SQL in prod. Three tables: `Tenants`, `Users`, `TenantMemberships`

**Testing**: xUnit v3. Handler tests with hand-written in-memory fakes. Api tests for the middleware (`DefaultHttpContext`), `WebApplicationFactory` endpoint tests through a test auth handler, and JwtBearer tests with locally signed tokens plus the startup guard. No test needs a database

**Target Platform**: Linux container (Azure Container Apps); macOS for local dev

**Project Type**: Web service (backend only)

**Performance Goals**: Identity and tenant checks add at most 2 small indexed queries per request; no explicit target at pilot scale

**Constraints**: `TreatWarningsAsErrors`; logs carry ids only; no new Azure services; Development-only behaviour must fail closed in other environments

**Scale/Scope**: Pilot: 1–5 clinics, under 20 staff users, a handful of memberships per user

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* Constitution v1.1.0.

| Principle | Status | How this plan complies |
|---|---|---|
| I. Tenant Isolation | PASS | Tenant comes only from `X-Clinic-Id`, verified against the caller's accessible membership on every request in one middleware (FR-015a). Tenant and role are taken from the stored row. No body/query reads. `TenantMembership` carries `TenantId`. `ITenantContext` throws if read before resolution (fails closed). Uniform 403 (FR-015b). `/me` and clinic resolution read only the caller's own memberships plus the clinic's id/name/status (exception (a), v1.0.2). `DevelopmentSeeder` runs only in Development (exception (b)) |
| II. Patient Safety | N/A | No bot behaviour |
| III. Data Minimisation | PASS | Staff data only, no patient data, so no retention or `/delete` scope. Logs carry user/tenant ids only. Tokens and emails are never logged (R8) |
| IV. Grounded Answers | N/A | |
| V. Channel-Agnostic Brain | PASS | `ITenantContext` and `ICurrentUser` are Application abstractions with no HTTP types. Telegram can populate `ITenantContext` from the bot id later |
| VI. Clean Architecture + CQRS | PASS | `SignInCommand`, `ResolveClinicAccessQuery` and `GetCurrentUserQuery` are handlers returning `Result`. Api middleware and endpoints only map and dispatch. Access rules live in Domain (`MembershipAccess`). Errors get `ErrorType`, mapped to HTTP status in one place (R6). Rich model (v1.1.0): sign-in rules in `User.RecordSignIn`, guarded status changes (Deleted is final), memberships changed only through `Tenant`, value objects (`EmailAddress`, `DisplayName`, `ExternalIdentity`, `Name`) validated in their `Create` |
| VII. Simplicity and Cost | PASS | No new Azure services. New packages: EF Design (required for migrations) and test-only packages (justified in R10). Auth uses only the first-party JwtBearer handler |
| VIII. Language per Clinic | N/A | |

Quality gates: zero-warning build, tests for every new handler and domain rule, `dotnet format` clean, a migration ships, and new staff tables are not patient stores. Prompt/tool changes: none, so no eval needed.

**Post-design re-check (after Phase 1)**: PASS. The design artifacts add no violations. Watch point for tasks: the `IUserMembershipReader` read port lives in Application (not Domain) because it returns a read model joining two aggregates. This follows Principle VI ("reached through ... Application-level abstractions").

## Project Structure

### Documentation (this feature)

```text
specs/001-identity-tenant-foundation/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R12
├── data-model.md        # Phase 1: entities, indexes, state rules
├── quickstart.md        # Phase 1: run + validation guide
├── contracts/
│   ├── http-headers.md  # Authorization (bearer), X-Clinic-Id, error responses
│   └── get-me.md        # GET /api/v1/me
└── tasks.md             # Phase 2 (/speckit-tasks; not created here)
```

### Source Code (repository root)

```text
src/
├── FrontBuddy.Domain/
│   ├── Abstractions/        Error (+ ErrorType), ErrorType
│   ├── Users/               User (+ PlatformRole, RecordSignIn, GrantPlatformAdmin, Delete),
│   │                        PlatformRole, UserErrors, IUserRepository
│   ├── Tenants/             Tenant (Create with explicit id overload, BeginOnboarding, AddMember fix), TenantErrors
│   └── TenantMemberships/   TenantMembership (internal Activate/Deactivate, via Tenant), MembershipAccess (accessibility rule)
├── FrontBuddy.Application/
│   ├── Abstractions/Authentication/  ICurrentUser, ExternalIdentityClaims (record)
│   ├── Abstractions/Tenancy/         ITenantContext
│   ├── Abstractions/Data/            IUnitOfWork, IUserMembershipReader, MembershipView, UniqueConstraintException
│   ├── Users/SignIn/                 SignInCommand, SignInCommandHandler, SignedInUserResponse
│   ├── Users/GetCurrentUser/         GetCurrentUserQuery, GetCurrentUserQueryHandler, CurrentUserResponse, MembershipResponse
│   └── Tenancy/ResolveClinicAccess/  ResolveClinicAccessQuery, ResolveClinicAccessQueryHandler, ClinicAccessResponse
├── FrontBuddy.Infrastructure/
│   ├── Persistence/              FrontBuddyDbContext (+ Users, TenantMemberships, IUnitOfWork, unique-violation translation)
│   ├── Persistence/Configurations/  User/Tenant/TenantMembership configs (indexes, string enums)
│   ├── Persistence/Repositories/    UserRepository, UserMembershipReader
│   ├── Persistence/Migrations/      InitialIdentity (generated)
│   └── Persistence/Seeding/         DevelopmentSeeder, DevSeedData (fixed ids)
└── FrontBuddy.Api/
    ├── Authentication/   ExternalIdentityClaimsMapper, BearerTokenGuard (dev keys only in Development),
    │                     CurrentUser (ICurrentUser impl), CurrentUserMiddleware
    ├── Tenancy/          TenantContext (ITenantContext impl), TenantContextMiddleware, RequireClinic() extension
    ├── Endpoints/        MeEndpoint, ResultExtensions (ErrorType → ProblemDetails)
    ├── DependencyInjection.cs  JwtBearer wiring, fallback policy, middleware order
    ├── FrontBuddy.Api.http     (+ /me examples with user-jwts token variables)
    └── Program.cs              calls the layers' DI, dev migrate + seed, maps endpoints

tests/
├── FrontBuddy.Application.Tests/  SignIn, GetCurrentUser, ResolveClinicAccess handlers; MembershipAccess; fakes
└── FrontBuddy.Api.Tests/          TestAuthHandler, /me endpoint, JwtBearer + startup guard, TenantContextMiddleware
```

**Structure Decision**: keep the existing four-project Clean Architecture layout and add the first two test projects under `tests/`, both added to `FrontBuddy.sln`. Infrastructure tests are deferred (accepted risk): the duplicate-key translation (SQL errors 2601/2627), the owned-type identity lookup and the membership join are verified only by quickstart §6. A SQL Server integration test project comes with the first feature whose repositories hold real query logic.

## Complexity Tracking

No constitution violations to justify.
