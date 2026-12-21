# Research: Identity and Tenant Foundation

No `NEEDS CLARIFICATION` items remained in Technical Context. This file records the design decisions the spec left to planning, plus the current-code gaps found while planning.

## R1. Authentication abstraction (FR-007, SC-004)

- **Decision**: one scheme, the built-in JwtBearer (`Microsoft.AspNetCore.Authentication.JwtBearer`), in every environment. It is configured from `Authentication:Schemes:Bearer` with `MapInboundClaims = false`, so the principal keeps the raw JWT claim names `iss`, `sub`, `email` and `name`. One Api-layer mapper (`ExternalIdentityClaimsMapper`) turns those into an Application record `ExternalIdentityClaims(Issuer, Subject, Email, DisplayName)` that `CurrentUserMiddleware` passes to `SignInCommand`. An empty `name` falls back to the email's local part. Entra External ID later sets `Authority` and `ValidAudiences` in configuration: same scheme, same claims (`oid` is not needed).
- **Rationale**: the dev path is the production path. Handlers only see `ICurrentUser` and `SignInCommand`; the Entra switch is configuration only, and the web app sends `Authorization: Bearer` from day one.
- **Alternatives**: a custom dev header scheme (the first implementation; replaced because it diverged from real auth and needed its own guard and parser); a custom `IIdentityProvider` interface (duplicates authentication handlers, loses fallback-policy support); Entra now (out of scope).

## R2. Development tokens (FR-008, FR-008a)

- **Decision**: `dotnet user-jwts create --project src/FrontBuddy.Api --name <subject> --claim email=<email> --claim "name=<display name>"`. The tool signs with a per-developer key stored in user secrets (`Authentication:Schemes:Bearer:SigningKeys`), sets `iss = dotnet-user-jwts`, `sub = --name`, audience from `launchSettings.json`, and expiry 3 months. `appsettings.Development.json` commits `ValidIssuer: dotnet-user-jwts` and `ValidAudiences: [http://localhost:5028]` (the same values the tool writes, so running it changes nothing tracked).
- Validation in code: `ValidateIssuer = true` and `ValidateAudience = true` always, so with no configured issuer or audience nothing is accepted (fail closed); lifetime and signature validation are on by default. Missing, malformed, expired, wrongly signed, wrong audience → JwtBearer challenge → 401. A valid token without `sub` or `email` → `CurrentUserMiddleware` returns 401 before sign-in, so no user is created.
- **Alternatives**: a test identity server or Entra test tenant (heavier, needs network); a hand-written token endpoint in the API (a sign-in surface that must never ship).

## R3. Development tokens never accepted outside Development (FR-008, SC-005)

- **Decision**: two layers. (1) User secrets, where `user-jwts` keeps the key, load only in Development. (2) `BearerTokenGuard.EnsureNoDevelopmentTokens` runs in `AddApiLayer` before `Build()`: outside Development, any `Authentication:Schemes:Bearer:SigningKeys` entry or a `ValidIssuer`/`ValidIssuers` value of `dotnet-user-jwts` throws `InvalidOperationException`. Outside Development the keys can only come from the Authority's metadata. In Production today (no Authority, no audience) every token is rejected with 401.
- **Rationale**: catches the realistic mistake (a key copied into env vars or app settings), and it's testable with `WebApplicationFactory` + `UseEnvironment("Production")`.
- **Alternatives**: rely on user secrets alone (an env var could still inject a key); reject the issuer per request (startup failure is louder and earlier).

## R4. Authorization defaults (FR-011)

- **Decision**: `AddAuthorizationBuilder().SetFallbackPolicy(RequireAuthenticatedUser)`. `/api/v1/status` gets `.AllowAnonymous()`.
- **Rationale**: new endpoints are protected by default.

## R5. Request pipeline and where checks run (FR-012, FR-015, FR-015a)

- **Decision**: `UseExceptionHandler → UseAuthentication → UseAuthorization → CurrentUserMiddleware → TenantContextMiddleware → endpoint`.
  - `CurrentUserMiddleware`: if the user is authenticated, map claims → `SignInCommand` via `ISender`. Success fills the scoped `CurrentUser`. A failure maps through the shared Result→ProblemDetails mapper (403 Suspended/Deleted, 409 email conflict). Anonymous requests pass through untouched (only AllowAnonymous endpoints reach here).
  - `TenantContextMiddleware`: acts only when the endpoint has `RequireClinicMetadata`, added by a `RequireClinic()` extension on a route group (future clinic-scoped endpoints live under `/api/v1/clinic/...` groups). It reads `X-Clinic-Id`: missing or not a Guid → 400. Otherwise it dispatches `ResolveClinicAccessQuery(currentUser.UserId, clinicId)`. Failure → the uniform 403 (R7); success fills the scoped `TenantContext`.
  - `ITenantContext` / `ICurrentUser` implementations throw `InvalidOperationException` if read before being set. Forgetting `RequireClinic()` on a clinic endpoint therefore fails closed (500), never cross-tenant.
- **Rationale**: one shared place for each check (FR-015a). Handlers stay HTTP-free. Middleware dispatching a command or query is the same "map + dispatch" the API layer already does.
- **Alternatives**: a MediatR pipeline behaviour (would need HTTP header access inside Application, and the Telegram path resolves tenants differently); endpoint filters (per-endpoint opt-in, easier to forget than a group-level marker, and no gain); doing it inside the authentication handler (mixes identity with tenancy; Entra swap would have to re-implement it).

## R6. Error types and HTTP mapping

- **Decision**: add `ErrorType { Failure, Validation, NotFound, Conflict, Forbidden }` to `Error` (`Error(Code, Name, Type)`), as `.claude/rules/dotnet.md` already requires. Add `ResultExtensions.ToProblem()` in Api: Validation→400, NotFound→404, Conflict→409, Forbidden→403, Failure→500, as RFC 9457 ProblemDetails with `type`, `title`, and the error `code` in extensions. New errors: `UserErrors.NotActive` (Forbidden), `UserErrors.EmailInUse` (Conflict, generic message "This sign-in can't be linked to an account."), `UserErrors.NotFound`, `TenantErrors.ClinicNotAccessible` (Forbidden). Fix `Error.None`/`NullValue` to `static readonly`.
- **Rationale**: one mapping place, as the rules require. 403/409 bodies are deterministic.

## R7. Uniform 403 (FR-015b)

- **Decision**: `ResolveClinicAccessQueryHandler` returns the single `TenantErrors.ClinicNotAccessible` for every rejection (no row, membership not Active, clinic Inactive/Removed, clinic id unknown). The handler logs the specific reason at Information with `UserId` and `TenantId` only. The middleware always writes the same ProblemDetails (no `traceId` extension on this response, so bodies are byte-identical) with `Cache-Control: no-store`.
- **Rationale**: one error value means the cases cannot diverge by accident. A test compares the response bytes for all four cases.
- **Note**: ASP.NET's default ProblemDetails adds `traceId`, which differs per request. The tenant middleware writes its 403 body directly, without `IProblemDetailsService`, to keep it constant.

## R8. Logging (FR-021)

- **Decision**: structured logs with `UserId`/`TenantId` only. Events: user created, display name refreshed, Created→Active, email mismatch warning (`UserId` only), sign-in rejected (`UserId`, reason), clinic access rejected (`UserId`, `TenantId`, reason). The `Authorization` and `X-Clinic-Id` headers are not logged (HTTP logging stays off). No email or name parameters in any log template. EF Core's `SaveChangesFailed` log is switched off (`CoreEventId.SaveChangesFailed` ignored in Infrastructure `DependencyInjection`), because the SQL Server message it logs quotes the duplicate key value, e.g. an email (found by T060). Unique violations are translated and handled; other database errors still propagate. Remaining risk: an unhandled database error is logged in full by the exception handler, and SQL Server's truncation message quotes the value. The value objects' length checks keep truncation errors out of this feature.

## R9. Active-membership rule placement (FR-015, FR-019)

- **Decision**: one Domain rule, `MembershipAccess.IsAccessible(MembershipStatus, TenantStatus)` → `membership == Active && tenant is Active or InProgress`. `IUserMembershipReader` (Application port, Infrastructure impl) returns raw `MembershipView(TenantId, TenantName, TenantStatus, MembershipStatus, Role)` rows for a user (all, or one tenant). Both `GetCurrentUserQueryHandler` and `ResolveClinicAccessQueryHandler` filter with the rule.
- **Rationale**: the rule is tested once in Domain/Application tests with fakes; no SQL-translated predicate to keep in sync. Rows per user are tiny.
- **Alternatives**: filter in SQL (rule duplicated in Infrastructure, untested without a DB).

## R10. Test stack

- **Decision**: xunit.v3 (current major), Microsoft.NET.Test.Sdk, xunit.runner.visualstudio; built-in `Assert`; hand-written fakes (`FakeUserRepository`, `FakeUserMembershipReader`, `FakeUnitOfWork`). `Microsoft.Extensions.TimeProvider.Testing` for `FakeTimeProvider`. `Microsoft.AspNetCore.Mvc.Testing` 10.0.12 for endpoint and startup-guard tests, with `public partial class Program` exposed. Endpoint tests authenticate through a test `AuthenticationHandler` (`TestAuthHandler`, made the default scheme in `ConfigureTestServices`), never through `user-jwts`. `BearerTokenTests` exercise the real JwtBearer configuration with tokens signed in the test by `JsonWebTokenHandler` and a random key injected as `SigningKeys`. Pin exact versions when the projects are created. Test-only packages are not shipped and add no Azure cost (Principle VII).
- **Alternatives**: Moq/NSubstitute (an extra dependency for a few fakes); EF InMemory/SQLite for handler tests (handlers depend on ports, so fakes are simpler); Testcontainers SQL (slow, Docker in CI; deferred until repositories carry real logic).

## R11. Persistence details

- **Decision**:
  - Use `TimeProvider` (built in) for timestamps; register `TimeProvider.System`.
  - `IUnitOfWork` in Application/Abstractions/Data, implemented by `FrontBuddyDbContext`.
  - Enums stored as strings for all of `PlatformRole`, `UserStatus`, `TenantStatus`, `MembershipRole`, `MembershipStatus` (`nvarchar(20)`). Only `PlatformRole` was required, but no migration has been applied yet, so switching now is free, and pilot metrics are hand-written SQL (product.md §7) where names beat numbers.
  - `PlatformRole` column: `nvarchar(20)`, default `'None'` (`HasDefaultValue`).
  - Indexes: unique `(ExternalIdentity_Issuer, ExternalIdentity_UserId)` declared inside the owned-type builder; unique `Email`; unique `(TenantId, UserId)` on memberships; FKs `Restrict` on delete.
  - Concurrent first sign-in: `FrontBuddyDbContext.SaveChangesAsync` translates SQL errors 2601/2627 into Application's `UniqueConstraintException`. Another request can create the same identity at two points: before this request's email check (the email then looks taken) or before its save (unique violation). In both cases `SignInCommandHandler` re-reads by external identity: found → sign in as that user through the normal path (status checked, display name refreshed); not found → `UserErrors.EmailInUse`. The unique index is what guarantees SC-006. Verified with 8 parallel first sign-ins against SQL Server (T060, T078).
  - Move `Microsoft.EntityFrameworkCore.Design` from Infrastructure to Api (EF tools need it in the startup project; it's `PrivateAssets=all`, so keeping it in Infrastructure has no use).
- **Migration name**: `InitialIdentity`, output dir `Persistence/Migrations`.

## R12. Development migrate + seed (FR-020, FR-020a, SC-001)

- **Decision**: in Development only, after `Build()`: `await db.Database.MigrateAsync()` then `DevelopmentSeeder.SeedAsync()`. The seeder upserts by fixed ids: it inserts what is missing and never overwrites. Fixed data (in `DevSeedData`, mirrored in the `.http` file):
  - User `d0000000-0000-0000-0000-000000000001`, issuer `dotnet-user-jwts`, subject `dev-admin`, email `admin@frontbuddy.dev`, display name `Dev Admin`, status Active, PlatformRole Admin.
  - Clinic `c0000000-0000-0000-0000-000000000001` "Dev Clinic Ternopil", Active. Membership Owner, Active.
  - Clinic `c0000000-0000-0000-0000-000000000002` "Dev Clinic Lviv", InProgress. Membership Receptionist, Active.
  - Domain additions needed: `Tenant.Create` and `User.Create` overloads taking an explicit id; `Tenant.BeginOnboarding`; `Tenant.ActivateMember`; `User.GrantPlatformAdmin`.
- **Rationale**: zero manual steps for SC-001. Fixed ids make the `.http` examples work. Production never migrates at startup (deployment concern, later feature).
- **Alternatives**: EF `HasData` (would put dev data in the production migration); a separate seeding CLI (one more thing to run).

## Current-code gaps found (to fix in this feature)

- `Tenant.AddMember` checks `user.Id == userId` (membership id, not user id). It should check `UserId`.
- `GetTenantQueryHandler` returns `null` for not found, against the Result rules. It's not used by this feature, so leave it, but don't copy the pattern.
- `UserConfiguration` is `public class`; make it `internal sealed` like the others.
- `EmailAddress.Create` throws on invalid input. Sign-in needs a non-throwing path: `Create` returns a `Result`.
- `CLAUDE.md` says "no UserSecretsId yet", but the Api csproj now has one. Update the CLAUDE.md line during implementation.
