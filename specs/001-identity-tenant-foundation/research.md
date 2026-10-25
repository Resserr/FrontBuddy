# Research: Identity and Tenant Foundation

No `NEEDS CLARIFICATION` items remained in Technical Context. This file records the design decisions the spec left to planning, plus the current-code gaps found while planning.

## R1. Authentication abstraction (FR-007, SC-004)

- **Decision**: use the built-in ASP.NET Core authentication pipeline as the abstraction. Every scheme must produce a `ClaimsPrincipal` with `iss`, `sub`, `email` and `name` claims. One Api-layer mapper turns those into an Application record `ExternalIdentityClaims(Issuer, Subject, Email, DisplayName)` that `CurrentUserMiddleware` passes to `SignInCommand`. The dev scheme is `DevHeader`. Entra External ID later adds a JwtBearer scheme with the same claim mapping (Entra uses `iss`/`sub`/`email`/`name`, and `oid` is not needed).
- **Rationale**: handlers only ever see `ICurrentUser` and `SignInCommand`, so replacing the scheme touches only `Program.cs` auth registration. No custom auth interface to maintain.
- **Alternatives**: a custom `IIdentityProvider` interface called by middleware (duplicates what authentication handlers already do, and loses `[Authorize]`/fallback policy support); Entra now (out of scope).

## R2. `X-Dev-User` header format (FR-008a)

- **Decision**: `X-Dev-User: <subject>;<email>;<display name>`. Split on the first two `;`, so the display name may contain `;`. Each part is percent-decoded (`Uri.UnescapeDataString`), so Cyrillic names travel as ASCII (`%D0%90...`). Kestrel rejects non-ASCII header bytes by default. The subject and email are required after trimming; an empty display name falls back to the email's local part. The email must parse with the `EmailAddress` value object. Any failure → `AuthenticateResult.Fail` → 401. Issuer is the constant `https://dev.frontbuddy.local`.
- **Rationale**: one header, easy to type in `.http` files and in the Angular dev proxy. Percent-encoding keeps it header-safe.
- **Alternatives**: JSON or base64 JSON in the header (unreadable in `.http` files); three separate headers (more to forget; partial states).

## R3. Dev sign-in gating and startup guard (FR-008, SC-005)

- **Decision**: options `Authentication:DevSignIn:Enabled` (bool, default false). At startup, `if (enabled && !env.IsDevelopment()) throw new InvalidOperationException(...)` before `Build()`. The `DevHeader` scheme is always registered as the default scheme. When not enabled, it returns `AuthenticateResult.NoResult()`, so every request is anonymous → the fallback policy yields 401 and `X-Dev-User` is ignored. `appsettings.Development.json` sets `Enabled: true`; `appsettings.json` leaves it false.
- **Rationale**: there is always a default scheme to challenge with (otherwise ASP.NET throws on challenge in prod), it fails closed, and the guard is testable with `WebApplicationFactory` + `UseEnvironment("Production")`.
- **Alternatives**: registering the scheme only in Development (prod challenge throws "No authenticationScheme" → 500, not 401).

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

- **Decision**: add `ErrorType { Failure, Validation, NotFound, Conflict, Forbidden }` to `Error` (`Error(Code, Name, Type)`), as `.claude/rules/dotnet.md` already requires. Add `ResultExtensions.ToProblem()` in Api: Validation→400, NotFound→404, Conflict→409, Forbidden→403, Failure→500, as RFC 7807 ProblemDetails with `type`, `title`, and the error `code` in extensions. New errors: `UserErrors.NotActive` (Forbidden), `UserErrors.EmailInUse` (Conflict, generic message "This sign-in can't be linked to an account."), `UserErrors.NotFound`, `TenantErrors.ClinicNotAccessible` (Forbidden). Fix `Error.None`/`NullValue` to `static readonly`.
- **Rationale**: one mapping place, as the rules require. 403/409 bodies are deterministic.

## R7. Uniform 403 (FR-015b)

- **Decision**: `ResolveClinicAccessQueryHandler` returns the single `TenantErrors.ClinicNotAccessible` for every rejection (no row, membership not Active, clinic Inactive/Removed, clinic id unknown). The handler logs the specific reason at Information with `UserId` and `TenantId` only. The middleware always writes the same ProblemDetails (no `traceId` extension on this response, so bodies are byte-identical) with `Cache-Control: no-store`.
- **Rationale**: one error value means the cases cannot diverge by accident. A test compares the response bytes for all four cases.
- **Note**: ASP.NET's default ProblemDetails adds `traceId`, which differs per request. The tenant middleware writes its 403 body directly, without `IProblemDetailsService`, to keep it constant.

## R8. Logging (FR-021)

- **Decision**: structured logs with `UserId`/`TenantId` only. Events: user created, display name refreshed, Created→Active, email mismatch warning (`UserId` only), sign-in rejected (`UserId`, reason), clinic access rejected (`UserId`, `TenantId`, reason). `X-Dev-User`, `X-Clinic-Id` are not logged as headers (HTTP logging stays off). No email or name parameters in any log template.

## R9. Active-membership rule placement (FR-015, FR-019)

- **Decision**: one Domain rule, `MembershipAccess.IsAccessible(MembershipStatus, TenantStatus)` → `membership == Active && tenant is Active or InProgress`. `IUserMembershipReader` (Application port, Infrastructure impl) returns raw `MembershipView(TenantId, TenantName, TenantStatus, MembershipStatus, Role)` rows for a user (all, or one tenant). Both `GetCurrentUserQueryHandler` and `ResolveClinicAccessQueryHandler` filter with the rule.
- **Rationale**: the rule is tested once in Domain/Application tests with fakes; no SQL-translated predicate to keep in sync. Rows per user are tiny.
- **Alternatives**: filter in SQL (rule duplicated in Infrastructure, untested without a DB).

## R10. Test stack

- **Decision**: xunit.v3 (current major), Microsoft.NET.Test.Sdk, xunit.runner.visualstudio; built-in `Assert`; hand-written fakes (`FakeUserRepository`, `FakeUserMembershipReader`, `FakeUnitOfWork`). `Microsoft.Extensions.TimeProvider.Testing` for `FakeTimeProvider`. `Microsoft.AspNetCore.Mvc.Testing` 10.0.12 for the 401 and startup-guard tests, with `public partial class Program` exposed. Pin exact versions when the projects are created. Test-only packages are not shipped and add no Azure cost (Principle VII).
- **Alternatives**: Moq/NSubstitute (an extra dependency for a few fakes); EF InMemory/SQLite for handler tests (handlers depend on ports, so fakes are simpler); Testcontainers SQL (slow, Docker in CI; deferred until repositories carry real logic).

## R11. Persistence details

- **Decision**:
  - Use `TimeProvider` (built in) for timestamps; register `TimeProvider.System`.
  - `IUnitOfWork` in Domain/Abstractions, implemented by `FrontBuddyDbContext`.
  - Enums stored as strings for all of `PlatformRole`, `UserStatus`, `TenantStatus`, `MembershipRole`, `MembershipStatus` (`nvarchar(20)`). Only `PlatformRole` was required, but no migration has been applied yet, so switching now is free, and pilot metrics are hand-written SQL (product.md §7) where names beat numbers.
  - `PlatformRole` column: `nvarchar(20)`, default `'None'` (`HasDefaultValue`).
  - Indexes: unique `(ExternalIdentity_Issuer, ExternalIdentity_UserId)` declared inside the owned-type builder; unique `Email`; unique `(TenantId, UserId)` on memberships; FKs `Restrict` on delete.
  - Concurrent first sign-in: `FrontBuddyDbContext.SaveChangesAsync` translates SQL errors 2601/2627 into Application's `UniqueConstraintException`. `SignInCommandHandler` catches it once on create and re-reads by external identity: found → use it; not found → `UserErrors.EmailInUse`. The unique index is what guarantees SC-006.
  - Move `Microsoft.EntityFrameworkCore.Design` from Infrastructure to Api (EF tools need it in the startup project; it's `PrivateAssets=all`, so keeping it in Infrastructure has no use).
- **Migration name**: `InitialIdentity`, output dir `Persistence/Migrations`.

## R12. Development migrate + seed (FR-020, FR-020a, SC-001)

- **Decision**: in Development only, after `Build()`: `await db.Database.MigrateAsync()` then `DevelopmentSeeder.SeedAsync()`. The seeder upserts by fixed ids: it inserts what is missing and never overwrites. Fixed data (in `DevSeedData`, mirrored in the `.http` file):
  - User `d0000000-0000-0000-0000-000000000001`, issuer `https://dev.frontbuddy.local`, subject `dev-admin`, email `admin@frontbuddy.dev`, display name `Dev Admin`, status Active, PlatformRole Admin.
  - Clinic `c0000000-0000-0000-0000-000000000001` "Dev Clinic Ternopil", Active. Membership Owner, Active.
  - Clinic `c0000000-0000-0000-0000-000000000002` "Dev Clinic Lviv", InProgress. Membership Receptionist, Active.
  - Domain additions needed: `Tenant.Create` and `User.Create` overloads taking an explicit id; `Tenant.BeginOnboarding`; `TenantMembership.Activate`; `User.SetPlatformRole`.
- **Rationale**: zero manual steps for SC-001. Fixed ids make the `.http` examples work. Production never migrates at startup (deployment concern, later feature).
- **Alternatives**: EF `HasData` (would put dev data in the production migration); a separate seeding CLI (one more thing to run).

## Current-code gaps found (to fix in this feature)

- `Tenant.AddMember` checks `user.Id == userId` (membership id, not user id). It should check `UserId`.
- `GetTenantQueryHandler` returns `null` for not found, against the Result rules. It's not used by this feature, so leave it, but don't copy the pattern.
- `UserConfiguration` is `public class`; make it `internal sealed` like the others.
- `EmailAddress.Create` throws on invalid input. The dev header parser needs a non-throwing path: add `EmailAddress.TryCreate` (or a `Result` factory), keeping `Create` for EF materialisation.
- `CLAUDE.md` says "no UserSecretsId yet", but the Api csproj now has one. Update the CLAUDE.md line during implementation.
