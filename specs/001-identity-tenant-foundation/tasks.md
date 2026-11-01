---

description: "Task list for Identity and Tenant Foundation"
---

# Tasks: Identity and Tenant Foundation

**Input**: Design documents from `specs/001-identity-tenant-foundation/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Requested (FR-022, and the constitution requires tests for every new handler and domain rule). Write each story's tests first and watch them fail.

**Organization**: Tasks are grouped by user story. Code rules are in `.claude/rules/dotnet.md`: `internal sealed` handlers with primary constructors, `Result` implicit conversions, errors in `<Aggregate>Errors` as `static readonly`, file-scoped namespaces, a `CancellationToken` on every async method.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1–US4 from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Packages and test projects

- [X] T001 Move the `Microsoft.EntityFrameworkCore.Design` 10.0.12 `PackageReference` (keep `IncludeAssets`/`PrivateAssets=all`) from `src/FrontBuddy.Infrastructure/FrontBuddy.Infrastructure.csproj` to `src/FrontBuddy.Api/FrontBuddy.Api.csproj`, then run `dotnet ef migrations list --project src/FrontBuddy.Infrastructure --startup-project src/FrontBuddy.Api` to confirm the tools load (it may report no migrations)
- [X] T002 [P] Create `tests/FrontBuddy.Application.Tests/FrontBuddy.Application.Tests.csproj` (net10.0, `IsPackable=false`) referencing `src/FrontBuddy.Application` and `src/FrontBuddy.Domain`, with the latest stable `xunit.v3`, `Microsoft.NET.Test.Sdk`, `xunit.runner.visualstudio` and `Microsoft.Extensions.TimeProvider.Testing` (exact versions pinned). Add `<InternalsVisibleTo Include="FrontBuddy.Application.Tests" />` to `src/FrontBuddy.Application/FrontBuddy.Application.csproj`. Add the project to `FrontBuddy.sln` under a `tests` solution folder (`dotnet sln add --solution-folder tests`)
- [X] T003 [P] Create `tests/FrontBuddy.Api.Tests/FrontBuddy.Api.Tests.csproj` (net10.0, `IsPackable=false`) referencing `src/FrontBuddy.Api`, with the same xUnit packages plus `Microsoft.AspNetCore.Mvc.Testing` 10.0.12. Add `<InternalsVisibleTo Include="FrontBuddy.Api.Tests" />` to `src/FrontBuddy.Api/FrontBuddy.Api.csproj`, append `public partial class Program;` to `src/FrontBuddy.Api/Program.cs`, and add the project to `FrontBuddy.sln` under `tests`
- [X] T004 Run `dotnet build FrontBuddy.sln` and `dotnet test FrontBuddy.sln`: zero warnings, both test projects discovered (0 tests is fine)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Domain model, persistence and migration, error mapping, authentication pipeline, and the core sign-in that fills `ICurrentUser`

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Domain

- [X] T005 [P] Add `ErrorType { Failure, Validation, NotFound, Conflict, Forbidden }` in `src/FrontBuddy.Domain/Abstractions/ErrorType.cs`. Change `src/FrontBuddy.Domain/Abstractions/Error.cs` to `public sealed record Error(string Code, string Name, ErrorType Type)` with `static readonly` `None` (`Failure`) and `NullValue` (`Failure`). Update `src/FrontBuddy.Domain/Tenants/TenantErrors.cs`: `MemberAlreadyExists` becomes `static readonly`, type `Conflict`
- [X] T006 [P] Add `PlatformRole { None = 0, Admin = 1 }` in `src/FrontBuddy.Domain/Users/PlatformRole.cs` (default value must be `None`)
- [X] T007 [P] Add `public static bool TryCreate(string? value, [NotNullWhen(true)] out EmailAddress? email)` to `src/FrontBuddy.Domain/Users/EmailAddress.cs`, sharing the existing validation (trim, lower-case, max 254, `MailAddress` round-trip). Keep `Create` throwing (used by EF materialisation)
- [X] T008 Update `src/FrontBuddy.Domain/Users/User.cs`: add `PlatformRole PlatformRole { get; private set; }` (set to `None` by `Create`), an overload `Create(Guid id, ExternalIdentity, EmailAddress, DisplayName, DateTime createdOnUtc)` used by the seeder (the existing overload delegates with `Guid.NewGuid()`), `SetPlatformRole(PlatformRole role, DateTime updatedOnUtc)`, and `bool RefreshDisplayName(DisplayName displayName, DateTime updatedOnUtc)` (updates and stamps `UpdatedOnUtc` only when the value differs; returns whether it changed). `Create` still sets status `Created` (depends on T006)
- [X] T009 [P] Add `src/FrontBuddy.Domain/Users/UserErrors.cs` with `static readonly` errors: `NotActive` = (`"User.NotActive"`, "The user account is not active.", Forbidden), `EmailInUse` = (`"User.EmailInUse"`, "This sign-in can't be linked to an account.", Conflict), `NotFound` = (`"User.NotFound"`, "The user was not found.", NotFound) (depends on T005)
- [X] T010 [P] Add `src/FrontBuddy.Domain/Users/IUserRepository.cs`: `Task<User?> GetByIdAsync(Guid id, CancellationToken)`, `Task<User?> GetByExternalIdentityAsync(ExternalIdentity identity, CancellationToken)`, `Task<bool> EmailExistsAsync(EmailAddress email, CancellationToken)`, `void Add(User user)`. Add `src/FrontBuddy.Domain/Abstractions/IUnitOfWork.cs`: `Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)`
- [X] T011 Update `src/FrontBuddy.Domain/Tenants/Tenant.cs`: fix `AddMember` to reject when `_members.Any(m => m.UserId == userId)` (it currently compares the membership `Id`), add `BeginOnboarding(DateTime updatedOnUtc)` → status `InProgress`, and add a `Create(Guid id, Name name, DateTime createdOnUtc)` overload (the existing one delegates with `Guid.NewGuid()`). Add to `src/FrontBuddy.Domain/Tenants/TenantErrors.cs`: `ClinicNotAccessible` = (`"Tenant.ClinicNotAccessible"`, "The selected clinic is not accessible.", Forbidden) and `ClinicHeaderInvalid` = (`"Tenant.ClinicHeaderInvalid"`, "The X-Clinic-Id header is missing or invalid.", Validation) (depends on T005)
- [X] T012 [P] Update `src/FrontBuddy.Domain/TenantMemberships/TenantMembership.cs`: add `Activate(DateTime updatedOnUtc)` → status `Active`, and make `Deactivate` take `DateTime updatedOnUtc` and stamp `UpdatedOnUtc`
- [X] T013 [P] Add `src/FrontBuddy.Domain/TenantMemberships/MembershipAccess.cs`: `public static class MembershipAccess { public static bool IsAccessible(MembershipStatus membershipStatus, TenantStatus tenantStatus) }`, returning true only when "membershipStatus == Active && tenantStatus in { Active, InProgress }"

### Application abstractions

- [X] T014 [P] Add `src/FrontBuddy.Application/Abstractions/Authentication/ICurrentUser.cs` (`Guid UserId { get; }`, `PlatformRole PlatformRole { get; }`) and `src/FrontBuddy.Application/Abstractions/Authentication/ExternalIdentityClaims.cs` (`public sealed record ExternalIdentityClaims(string Issuer, string Subject, string Email, string DisplayName)`)
- [X] T015 [P] Add `src/FrontBuddy.Application/Abstractions/Tenancy/ITenantContext.cs` (`Guid TenantId { get; }`, `MembershipRole Role { get; }`)
- [X] T016 [P] Add `src/FrontBuddy.Application/Abstractions/Data/MembershipView.cs` (`public sealed record MembershipView(Guid TenantId, string TenantName, TenantStatus TenantStatus, MembershipStatus MembershipStatus, MembershipRole Role)`), `src/FrontBuddy.Application/Abstractions/Data/IUserMembershipReader.cs` (`Task<IReadOnlyList<MembershipView>> GetForUserAsync(Guid userId, CancellationToken)`, `Task<MembershipView?> GetForUserAndTenantAsync(Guid userId, Guid tenantId, CancellationToken)`), and `src/FrontBuddy.Application/Abstractions/Data/UniqueConstraintException.cs` (`public sealed class UniqueConstraintException(string message, Exception inner) : Exception`)

### Persistence

- [X] T017 Update `src/FrontBuddy.Infrastructure/Persistence/Configurations/UserConfiguration.cs`: make it `internal sealed`. Inside `OwnsOne(ExternalIdentity)`: `Issuer` "nvarchar(200)" required, `UserId` "nvarchar(250)" required, and `HasIndex(e => new { e.Issuer, e.UserId }).IsUnique().HasDatabaseName("UX_Users_ExternalIdentity")`. `Email` "nvarchar(200)" required with unique index `UX_Users_Email`. `DisplayName` "nvarchar(200)" required. `Status` stored as string `HasMaxLength(20)`. `PlatformRole` stored as string `HasMaxLength(20)`, `.HasDefaultValue(PlatformRole.None)` (DB default `'None'`) (depends on T008)
- [X] T018 [P] Update `src/FrontBuddy.Infrastructure/Persistence/Configurations/TenantConfiguration.cs`: `Name` required, `Status` stored as string `HasMaxLength(20)`. Update `src/FrontBuddy.Infrastructure/Persistence/Configurations/TenantMembershipConfiguration.cs`: `Role` and `Status` stored as strings `HasMaxLength(20)`, unique index on `(TenantId, UserId)` named `UX_TenantMemberships_TenantId_UserId`, index `IX_TenantMemberships_UserId`, both FKs `OnDelete(DeleteBehavior.Restrict)`
- [X] T019 Update `src/FrontBuddy.Infrastructure/Persistence/FrontBuddyDbContext.cs`: make it `sealed`, add `DbSet<User> Users` and `DbSet<TenantMembership> TenantMemberships`, implement `IUnitOfWork`, and override `SaveChangesAsync` to catch `DbUpdateException` whose inner `SqlException.Number` is 2601 or 2627 and rethrow as `UniqueConstraintException` (depends on T010, T016)
- [X] T020 [P] Add `src/FrontBuddy.Infrastructure/Persistence/Repositories/UserRepository.cs` (`internal sealed`, implements `IUserRepository`; `GetByExternalIdentityAsync` matches both owned columns; pass `CancellationToken` through)
- [X] T021 [P] Add `src/FrontBuddy.Infrastructure/Persistence/Repositories/UserMembershipReader.cs` (`internal sealed`, implements `IUserMembershipReader`; `AsNoTracking` join of `TenantMemberships` with `Tenants` projecting to `MembershipView`; no status filtering, which is the handlers' job)
- [X] T022 Update `src/FrontBuddy.Infrastructure/DependencyInjection.cs`: register `IUserRepository`, `IUserMembershipReader`, `IUnitOfWork` (resolving the same `FrontBuddyDbContext`), and `TimeProvider.System` as a singleton `TimeProvider` (depends on T019–T021)
- [X] T023 Generate the migration: `dotnet ef migrations add InitialIdentity --project src/FrontBuddy.Infrastructure --startup-project src/FrontBuddy.Api --output-dir Persistence/Migrations`. Check the generated file creates `Tenants`, `Users`, `TenantMemberships` with string enum columns, the `'None'` default on `PlatformRole`, and the three unique indexes named above. Never edit it after it has been applied (depends on T017–T019, T001)

### API pipeline

- [X] T024 [P] Add `src/FrontBuddy.Api/Endpoints/ResultExtensions.cs`: `internal static IResult ToProblem(this Result result)` mapping `ErrorType` Validation→400, Forbidden→403, NotFound→404, Conflict→409, Failure→500 to `TypedResults.Problem(...)` with `title` = error name and a `code` extension = `Error.Code` (contract: `contracts/http-headers.md`). Throws if called on a success
- [X] T025 [P] Add `src/FrontBuddy.Api/Authentication/DevSignInOptions.cs` (section `Authentication:DevSignIn`, `bool Enabled` default false; constants `Issuer = "https://dev.frontbuddy.local"`, `HeaderName = "X-Dev-User"`, `SchemeName = "DevHeader"`) and `src/FrontBuddy.Api/Authentication/DevHeaderAuthenticationHandler.cs` (`AuthenticationHandler<AuthenticationSchemeOptions>`; injects `IOptions<DevSignInOptions>` and `IHostEnvironment`). When not (Development AND Enabled) → `NoResult()`. Missing header → `NoResult()`. Otherwise split on the first two `;`, percent-decode each part with `Uri.UnescapeDataString`; empty subject or `EmailAddress.TryCreate` failure → `Fail("Invalid X-Dev-User header")`; empty display name → email local part. Success → principal with claims `iss`, `sub`, `email`, `name`. Never log the header value (contract: `contracts/http-headers.md`) (depends on T007) — **superseded by Phase 8 (JwtBearer)**
- [X] T026 [P] Add `src/FrontBuddy.Api/Authentication/ExternalIdentityClaimsMapper.cs`: `static bool TryMap(ClaimsPrincipal, out ExternalIdentityClaims?)` reading `iss`/`sub`/`email`/`name`, the only place that knows claim names (R1). Add `src/FrontBuddy.Api/Authentication/CurrentUser.cs`: `internal sealed class CurrentUser : ICurrentUser` with `Set(Guid userId, PlatformRole role)`; getters throw `InvalidOperationException` if not set
- [X] T027 Add `src/FrontBuddy.Application/Users/SignIn/SignInCommand.cs` (`sealed record SignInCommand(ExternalIdentityClaims Identity) : ICommand<SignedInUserResponse>`), `SignedInUserResponse.cs` (`sealed record SignedInUserResponse(Guid UserId, PlatformRole PlatformRole)`) and `SignInCommandHandler.cs`, core behaviour only: look up by `ExternalIdentity(Issuer, Subject)`. Found and status `Suspended` or `Deleted` → `UserErrors.NotActive`, nothing saved. Found and `Active` → return it. Not found → `User.Create(...)` then `Activate(now)`, `Add`, `SaveChangesAsync` (platform role None). Time from `TimeProvider`. Log only `UserId` (refresh, Created activation, email checks and race handling come in US3) (depends on T008–T010, T014)
- [X] T028 Add `src/FrontBuddy.Api/Authentication/CurrentUserMiddleware.cs`: if `context.User.Identity?.IsAuthenticated` is true, map claims (T026). Mapping failure → 401. Otherwise `ISender.Send(new SignInCommand(...))`; failure → write `result.ToProblem()` and stop; success → `CurrentUser.Set(...)`. Anonymous requests pass through (depends on T024, T026, T027)
- [X] T029 Update `src/FrontBuddy.Api/Program.cs`: bind `DevSignInOptions`; `AddAuthentication(DevSignInOptions.SchemeName).AddScheme<AuthenticationSchemeOptions, DevHeaderAuthenticationHandler>(...)`; `AddAuthorizationBuilder().SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())`; register `CurrentUser` scoped as itself and as `ICurrentUser`; pipeline `UseExceptionHandler → UseAuthentication → UseAuthorization → UseMiddleware<CurrentUserMiddleware>`. Add `.AllowAnonymous()` to the status endpoint in `src/FrontBuddy.Api/Endpoints/StatusEndpoint.cs` (leave its debug delay as is) (depends on T025, T028) — **superseded by Phase 8 (JwtBearer)**
- [X] T030 [P] Set `"Authentication": { "DevSignIn": { "Enabled": true } }` in `src/FrontBuddy.Api/appsettings.Development.json` and `"Enabled": false` in `src/FrontBuddy.Api/appsettings.json` — **superseded by Phase 8 (JwtBearer)**

### Shared test fakes

- [X] T031 [P] Add fakes in `tests/FrontBuddy.Application.Tests/Fakes/`: `FakeUserRepository.cs` (in-memory list; `Add` records; optional "throw `UniqueConstraintException` on next save" hook via the unit of work), `FakeUserMembershipReader.cs` (in-memory `MembershipView` list), `FakeUnitOfWork.cs` (counts saves; can be primed to throw `UniqueConstraintException` once), `FakeCurrentUser.cs`, `FakeTenantContext.cs`. Use `FakeTimeProvider` for time

- [X] T031a [P] Add domain tests in `tests/FrontBuddy.Application.Tests/Domain/`: `TenantTests.cs` (AddMember for a new user → success, membership status Created; a second AddMember for the same **UserId** → `TenantErrors.MemberAlreadyExists`; a different user → success; `BeginOnboarding` → InProgress, `UpdatedOnUtc` set), `TenantMembershipTests.cs` (`Activate` → Active + `UpdatedOnUtc`; `Deactivate` → Inactive + `UpdatedOnUtc`), `UserTests.cs` (`Create` → status Created, `PlatformRole.None`; `SetPlatformRole(Admin)` → Admin + `UpdatedOnUtc`; `RefreshDisplayName` with the same value → false, `UpdatedOnUtc` unchanged; with a new value → true, updated), `EmailAddressTests.cs` (`TryCreate`: `" Anna@Clinic.UA "` → `anna@clinic.ua`; empty, null, `not-an-email` and a 255-character address → false) (depends on T005–T013)

**Checkpoint**: `dotnet build` is clean, the migration exists, and an authenticated dev request reaches endpoints with `ICurrentUser` set

---

## Phase 3: User Story 1 - Staff member sees who they are and which clinics they can work in (Priority: P1) 🎯 MVP

**Goal**: `GET /api/v1/me` returns the user, platform role and accessible memberships

**Independent Test**: as the seeded dev user, `/me` lists exactly two memberships with the right roles and `platformRole: "Admin"`. Covered by the handler tests below, without a DB

### Tests for User Story 1 ⚠️

- [X] T032 [P] [US1] Add `tests/FrontBuddy.Application.Tests/Users/GetCurrentUserQueryHandlerTests.cs`: (a) Active/Owner in an Active clinic and Active/Receptionist in an InProgress clinic → both returned with tenant id, name, role, sorted by `tenantName`; (b) Inactive and Created memberships excluded; (c) memberships in Inactive and Removed clinics excluded; (d) no memberships → empty list, success; (e) user with `PlatformRole.None` who is Owner → `"None"`; (f) `PlatformRole.Admin` → `"Admin"`; (g) current user id not in the repository → `UserErrors.NotFound`
- [X] T033 [P] [US1] Add `tests/FrontBuddy.Api.Tests/Authentication/CurrentUserMiddlewareTests.cs` (`DefaultHttpContext` + fake `ISender`): authenticated, sign-in returns `UserErrors.NotActive` → 403 ProblemDetails with `code` `User.NotActive` and the next delegate not called; `UserErrors.EmailInUse` → 409 `User.EmailInUse`; success → `CurrentUser` set and next called; anonymous → next called, sender not called
- [X] T034 [P] [US1] Add `tests/FrontBuddy.Api.Tests/Endpoints/MeEndpointTests.cs` using `WebApplicationFactory<Program>` with environment `"Testing"` and an in-memory config `Database:ConnectionString` = a dummy value: `GET /api/v1/me` without authentication → 401; `GET /api/v1/status` is not 401 (anonymous allowed; don't assert 200, because the debug delay errors)

### Implementation for User Story 1

- [X] T035 [P] [US1] Add `src/FrontBuddy.Application/Users/GetCurrentUser/GetCurrentUserQuery.cs` (`sealed record GetCurrentUserQuery : IQuery<CurrentUserResponse>`), `CurrentUserResponse.cs` (`sealed record CurrentUserResponse(Guid Id, string Email, string DisplayName, string PlatformRole, IReadOnlyList<MembershipResponse> Memberships)`) and `MembershipResponse.cs` (`sealed record MembershipResponse(Guid TenantId, string TenantName, string Role)`), matching `contracts/get-me.md`
- [X] T036 [US1] Add `src/FrontBuddy.Application/Users/GetCurrentUser/GetCurrentUserQueryHandler.cs`: read `ICurrentUser.UserId`, load the user via `IUserRepository.GetByIdAsync` (missing → `UserErrors.NotFound`), load `IUserMembershipReader.GetForUserAsync`, keep rows where `MembershipAccess.IsAccessible(m.MembershipStatus, m.TenantStatus)`, order by `TenantName`, and map enums with `ToString()` (depends on T035)
- [X] T037 [US1] Add `src/FrontBuddy.Api/Endpoints/MeEndpoint.cs` (`MapMeEndpoint`: `GET /api/v1/me` → `ISender.Send(new GetCurrentUserQuery())` → `Ok` or `ToProblem()`; `.WithName("GetCurrentUser")`) and call `app.MapMeEndpoint()` in `src/FrontBuddy.Api/Program.cs` (depends on T036)

**Checkpoint**: T032–T034 pass; `/me` works for any authenticated, active user

---

## Phase 4: User Story 2 - Requests are scoped to a clinic the caller actually belongs to (Priority: P1)

**Goal**: `X-Clinic-Id` is verified in one shared middleware for `RequireClinic()` groups; `ITenantContext` is filled from the stored membership; all rejections give one identical 403

**Independent Test**: middleware and handler tests for member, non-member, deactivated/invited membership, Inactive/Removed/InProgress clinic, unknown clinic, and missing/malformed header. No feature endpoint needed

### Tests for User Story 2 ⚠️

- [X] T038 [P] [US2] Add `tests/FrontBuddy.Application.Tests/TenantMemberships/MembershipAccessTests.cs`: a theory over every `MembershipStatus` × `TenantStatus` pair; true only for (Active, Active) and (Active, InProgress)
- [X] T039 [P] [US2] Add `tests/FrontBuddy.Application.Tests/Tenancy/ResolveClinicAccessQueryHandlerTests.cs`: Active membership in an Active clinic → success with tenant id and stored role; InProgress clinic → success; no row (non-member, or unknown clinic id) → `TenantErrors.ClinicNotAccessible`; Inactive, Created or Deleted membership → the same error; Inactive or Removed clinic → the same error (assert the very same `Error` instance in each failure case)
- [X] T040 [P] [US2] Add `tests/FrontBuddy.Api.Tests/Tenancy/TenantContextMiddlewareTests.cs` (`DefaultHttpContext` with an endpoint carrying `RequireClinicMetadata`, `CurrentUser` set, fake `ISender`): header missing → 400 `Tenant.ClinicHeaderInvalid` and the sender is not called; header `not-a-guid` → 400 and the sender is not called; sender returns `ClinicNotAccessible` for four different clinic ids → each response is 403 with `Cache-Control: no-store` and byte-identical body bytes and content type; in every 400/403 case assert `next` was never invoked and `TenantContext` is still unset; success → `TenantContext` holds the id and role, and next is called; an endpoint without the metadata → next called, sender not called, even when the header is present; `TenantContext` getters throw before being set
- [X] T041 [P] [US2] Add `tests/FrontBuddy.Api.Tests/Tenancy/SuspendedUserClinicRequestTests.cs`: run `CurrentUserMiddleware` followed by `TenantContextMiddleware` on a `DefaultHttpContext` for an endpoint with `RequireClinicMetadata` and a valid `X-Clinic-Id`; the fake sender returns `UserErrors.NotActive` for `SignInCommand` → response 403 `User.NotActive`, `ResolveClinicAccessQuery` is never sent, and the endpoint delegate is not invoked (scenario 2.4)

### Implementation for User Story 2

- [X] T042 [P] [US2] Add `src/FrontBuddy.Application/Tenancy/ResolveClinicAccess/ResolveClinicAccessQuery.cs` (`sealed record ResolveClinicAccessQuery(Guid UserId, Guid TenantId) : IQuery<ClinicAccessResponse>`) and `ClinicAccessResponse.cs` (`sealed record ClinicAccessResponse(Guid TenantId, MembershipRole Role)`)
- [X] T043 [US2] Add `src/FrontBuddy.Application/Tenancy/ResolveClinicAccess/ResolveClinicAccessQueryHandler.cs`: `IUserMembershipReader.GetForUserAndTenantAsync`. Null, or not `MembershipAccess.IsAccessible` → log the reason (`NoMembership`, `MembershipNotActive`, `ClinicNotAccessible`) at Information with `UserId` and `TenantId` only, and return `TenantErrors.ClinicNotAccessible`. Otherwise return the stored tenant id and role (depends on T042)
- [X] T044 [P] [US2] Add `src/FrontBuddy.Api/Tenancy/TenantContext.cs` (`internal sealed class TenantContext : ITenantContext` with `Set(Guid, MembershipRole)`; getters throw `InvalidOperationException` if unset), `src/FrontBuddy.Api/Tenancy/RequireClinicMetadata.cs` (marker), and `src/FrontBuddy.Api/Tenancy/RequireClinicExtensions.cs` (`public static TBuilder RequireClinic<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder` adding the metadata)
- [X] T045 [US2] Add `src/FrontBuddy.Api/Tenancy/TenantContextMiddleware.cs`: skip unless `context.GetEndpoint()?.Metadata.GetMetadata<RequireClinicMetadata>()` is present. Read only the `X-Clinic-Id` header (never route values, query or body); missing or unparsable Guid → `TenantErrors.ClinicHeaderInvalid.ToProblem()`. Send `ResolveClinicAccessQuery(currentUser.UserId, id)`. Failure → write the uniform 403 directly: status 403, `Content-Type: application/problem+json`, `Cache-Control: no-store`, and a constant body serialised once (`type` `https://tools.ietf.org/html/rfc9110#section-15.5.4`, `title` "Forbidden", `status` 403, `detail` "The selected clinic is not accessible.", `code` "Tenant.ClinicNotAccessible"; no `traceId`). Success → `TenantContext.Set(...)`, then next (depends on T043, T044)
- [X] T046 [US2] Update `src/FrontBuddy.Api/Program.cs`: register `TenantContext` scoped as itself and as `ITenantContext`; add `app.UseMiddleware<TenantContextMiddleware>()` right after `CurrentUserMiddleware` (depends on T045)

**Checkpoint**: T038–T041 pass; any future `MapGroup("/api/v1/clinic").RequireClinic()` endpoint is tenant-scoped automatically

---

## Phase 5: User Story 3 - Developer signs in locally without a real identity provider (Priority: P2)

**Goal**: full sign-in rules (refresh the display name, keep the email, activate a Created user, email conflict, race) plus the development-token edge cases and the non-Development startup guard

**Independent Test**: handler and auth-handler tests, plus the startup-guard factory test

### Tests for User Story 3 ⚠️

- [X] T047 [P] [US3] Add `tests/FrontBuddy.Application.Tests/Users/SignInCommandHandlerTests.cs`: new identity → one user added, status Active, `PlatformRole.None`, one save; same identity again → no add; existing user with a new display name → name updated, `UpdatedOnUtc` set, saved; same name → no save; existing user with a different email → stored email unchanged, success, a warning logged (capture with a list-backed `ILogger<T>` test double; assert that no log message or state contains either email); Created user → becomes Active and saved; Suspended → `UserErrors.NotActive`, no save; Deleted → `UserErrors.NotActive`; new identity whose email exists → `UserErrors.EmailInUse`, nothing added; save throws `UniqueConstraintException` and the re-read finds the identity → success with that user; throws and the re-read finds nothing → `UserErrors.EmailInUse`
- [X] T048 [P] [US3] Add `tests/FrontBuddy.Api.Tests/Authentication/DevHeaderAuthenticationHandlerTests.cs`: Development + Enabled + `dev-admin;admin@frontbuddy.dev;Dev Admin` → success with `iss` `https://dev.frontbuddy.local`, `sub`, `email`, `name`; a display name containing `;` is kept whole; a percent-encoded Cyrillic name is decoded; an empty display name → email local part; header missing → `NoResult`; `onlysubject` → `Fail`; `;a@b.c;Name` (empty subject) → `Fail`; `dev;not-an-email;X` → `Fail`; Enabled=false with a valid header → `NoResult`; environment `Production` + Enabled with a valid header → `NoResult` — **superseded by Phase 8 (JwtBearer)**
- [X] T049 [P] [US3] Add `tests/FrontBuddy.Api.Tests/Startup/DevSignInGuardTests.cs`: `WebApplicationFactory<Program>` with `UseEnvironment("Production")`, `Authentication:DevSignIn:Enabled=true` and a dummy connection string → creating the client throws `InvalidOperationException` mentioning `Authentication:DevSignIn:Enabled`; Production with the flag false → client created, `GET /api/v1/me` with a valid `X-Dev-User` → 401 — **superseded by Phase 8 (JwtBearer)**

### Implementation for User Story 3

- [X] T050 [US3] Extend `src/FrontBuddy.Application/Users/SignIn/SignInCommandHandler.cs` per `data-model.md` "Sign-in transitions". Found + `Created` → `Activate(now)`. Found + Active/Created → `RefreshDisplayName`; if the provider email (normalised via `EmailAddress.TryCreate`) differs from the stored one → `LogWarning` with `UserId` only, and don't change the email; save only if something changed. Not found → if `EmailExistsAsync` → `UserErrors.EmailInUse`; else create + activate; on `UniqueConstraintException` re-read by external identity once (found → return it, else `UserErrors.EmailInUse`). Log user creation and activation with `UserId` only (depends on T047)
- [X] T051 [US3] Add `src/FrontBuddy.Api/Authentication/DevSignInGuard.cs` (`static void EnsureAllowed(IConfiguration, IHostEnvironment)` throwing `InvalidOperationException("Authentication:DevSignIn:Enabled is only allowed in the Development environment.")` when enabled outside Development) and call it in `src/FrontBuddy.Api/Program.cs` before `builder.Build()` (depends on T049) — **superseded by Phase 8 (JwtBearer)**

**Checkpoint**: T047 and Phase 8 tests pass; development tokens fail closed everywhere except Development

---

## Phase 6: User Story 4 - Developer gets a ready-to-use local dataset (Priority: P3)

**Goal**: in Development, migrations and an idempotent fixed seed are applied at startup; a `.http` file exercises it

**Independent Test**: quickstart §3: fresh DB, `dotnet run`, send the `.http` `/me` request → Admin + two memberships; a restart creates no duplicates

### Implementation for User Story 4

- [X] T052 [P] [US4] Add `src/FrontBuddy.Infrastructure/Persistence/Seeding/DevSeedData.cs` with the fixed values from research R12: user id `d0000000-0000-0000-0000-000000000001`, issuer `dotnet-user-jwts` (was `https://dev.frontbuddy.local` before Phase 8), subject `dev-admin`, email `admin@frontbuddy.dev`, display name `Dev Admin`; clinic `c0000000-0000-0000-0000-000000000001` "Dev Clinic Ternopil" (Active, membership Owner); clinic `c0000000-0000-0000-0000-000000000002` "Dev Clinic Lviv" (InProgress, membership Receptionist)
- [X] T053 [US4] Add `src/FrontBuddy.Infrastructure/Persistence/Seeding/DevelopmentSeeder.cs` (`public static Task SeedAsync(IServiceProvider, CancellationToken)` or a scoped service): for each fixed entity, insert only if its id is missing. The user is created via `User.Create(id, ...)`, then `Activate`, `SetPlatformRole(Admin)`. Clinics via `Tenant.Create(id, ...)`, with `BeginOnboarding` for Lviv. Memberships via `tenant.AddMember(...)`, then `Activate` (only if the tenant has no membership for that user). Never overwrite existing rows. One `SaveChangesAsync` (depends on T052, T008, T011, T012)
- [X] T054 [US4] Update `src/FrontBuddy.Api/Program.cs`: after `Build()`, only `if (app.Environment.IsDevelopment())`, create a scope, `await db.Database.MigrateAsync()`, then run `DevelopmentSeeder`. Never in other environments (depends on T053)
- [X] T055 [P] [US4] Update `src/FrontBuddy.Api/FrontBuddy.Api.http`: keep the status request; add `@devAdmin = dev-admin;admin@frontbuddy.dev;Dev Admin` and `@clinicTernopil = c0000000-0000-0000-0000-000000000001`; add requests: `GET /api/v1/me` with `X-Dev-User: {{devAdmin}}`; `/me` without the header (expect 401); `/me` as `dev-new;new@frontbuddy.dev;New Person`; `/me` as `other;admin@frontbuddy.dev;Clash` (expect 409); a commented example of a clinic-scoped request sending `X-Clinic-Id: {{clinicTernopil}}` — **superseded by Phase 8 (JwtBearer)**

**Checkpoint**: quickstart §3 passes against local SQL Server

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T056 [P] Update `CLAUDE.md`: Backend commands: drop "Fails until `Microsoft.EntityFrameworkCore.Design` is referenced"; DB connection: mention `dotnet user-secrets` (Api now has a `UserSecretsId`); Test: test projects now exist under `tests/`; add one line on how local calls authenticate (see `src/FrontBuddy.Api/FrontBuddy.Api.http`) and that the Development API auto-migrates and seeds
- [X] T057 SC-003 audit: search `src/` for tenant ids read from bodies or query strings (`grep -rniE "tenantid|clinicid" src --include=*.cs`, and check that no endpoint takes a `TenantId` parameter or DTO field). Confirm `X-Clinic-Id` is read only in `TenantContextMiddleware`
- [X] T058 Privacy audit (FR-021): check every new `Log*` call in `src/` carries only `UserId`/`TenantId`, with no email, display name or header values
- [X] T059 Run `dotnet build FrontBuddy.sln` (zero warnings), `dotnet format FrontBuddy.sln --verify-no-changes`, `dotnet test FrontBuddy.sln`; fix any issues
- [X] T060 Run `quickstart.md` §2–§6 against local SQL Server (Docker) and record the results; if it can't be run, say so explicitly
  - Result (2026-11-01, local SQL Server 2025 in Docker): §2 `InitialIdentity` listed and applied. §3 admin → 200 with Lviv/Receptionist and Ternopil/Owner, no token → 401, `dev-new` → 200 with no memberships and still one user after a repeat, email clash → 409 `User.EmailInUse`; restart adds no seed rows (2/2/2). §4 suspended → 403 `User.NotActive`, back to Active → 200; Ternopil membership Inactive → only Lviv listed. §5 Production + dev issuer → startup refused with the guard message; Production without it → dev tokens 401, no migrate or seed. §6 all three inserts → error 2601 on `UX_Users_ExternalIdentity`, `UX_Users_Email`, `UX_TenantMemberships_TenantId_UserId`. The parallel first sign-in initially returned one 409 and the log quoted emails: fixed by T078 and T079, then 3 rounds × 8 parallel requests → all 200, one user each, no personal data in the log

---

## Phase 8: Change — JwtBearer replaces the dev header sign-in (2026-10-25)

**Why**: the custom dev header diverged from real auth. Spec FR-007, FR-008, FR-008a, FR-020a/b, SC-004 and SC-005 were revised; research R1–R3 rewritten.

- [X] T061 Delete `src/FrontBuddy.Api/Authentication/{DevHeaderAuthenticationHandler,DevSignInOptions,DevSignInGuard}.cs` and their tests (`tests/FrontBuddy.Api.Tests/Authentication/DevHeaderParsingTests.cs`, `tests/FrontBuddy.Api.Tests/Startup/DevSignInGuardTests.cs`); remove `Authentication:DevSignIn` from both appsettings files
- [X] T062 Reference `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.12 from `src/FrontBuddy.Api/FrontBuddy.Api.csproj`; in `src/FrontBuddy.Api/DependencyInjection.cs` register `AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(...)` with `MapInboundClaims = false`, `ValidateIssuer = true`, `ValidateAudience = true` (R2)
- [X] T063 Add `src/FrontBuddy.Api/Authentication/BearerTokenGuard.cs`: outside Development, a `SigningKeys` entry or the `dotnet-user-jwts` issuer under `Authentication:Schemes:Bearer` throws `InvalidOperationException` before `Build()` (R3)
- [X] T064 Config: `appsettings.Development.json` → `Authentication:Schemes:Bearer` `ValidIssuer: dotnet-user-jwts`, `ValidAudiences: [http://localhost:5028]`; `appsettings.json` → empty `Authority` and `ValidAudiences` placeholders for Entra
- [X] T065 `ExternalIdentityClaimsMapper`: a missing or blank `name` claim falls back to the email's local part (moved from the old header parser)
- [X] T066 `DevSeedData.Issuer` = `dotnet-user-jwts` (the seeded admin's subject `dev-admin` is the `--name` value)
- [X] T067 Tests: `tests/FrontBuddy.Api.Tests/TestSupport/TestAuthHandler.cs` (X-Test-* headers → claims) made the default scheme by `ApiFactory`; rewrite `MeEndpointTests` to use it (anonymous → 401, no email → 401, missing name → local part)
- [X] T068 Tests: `tests/FrontBuddy.Api.Tests/Authentication/BearerTokenTests.cs` with the real JwtBearer config and tokens signed via `JsonWebTokenHandler`: valid → 200 with claims mapped; missing, expired, wrong key, wrong audience, not a JWT → 401 and no user; dev-signed token in Production → 401; Production + `SigningKeys` / `ValidIssuer` / `ValidIssuers` = `dotnet-user-jwts` → startup throws
- [X] T069 `src/FrontBuddy.Api/FrontBuddy.Api.http`: token variables (`devAdminToken`, `devNewToken`, `emailClashToken`), each preceded by its `dotnet user-jwts create` command; `Authorization: Bearer {{...}}` on every `/me` request
- [X] T070 Docs: spec, plan, research, data-model, quickstart, contracts and `CLAUDE.md` describe bearer tokens; no `X-Dev-User` mentions remain
- [X] T071 `dotnet build` (zero warnings), `dotnet test --solution FrontBuddy.sln`, `dotnet format --verify-no-changes` on touched files

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none
- **Foundational (Phase 2)**: depends on Setup; blocks all stories. Order inside: Domain (T005–T013) → Application abstractions (T014–T016) → Persistence (T017–T023) → API pipeline (T024–T030); T031 any time after T010/T014–T016
- **US1 (Phase 3)** and **US2 (Phase 4)**: both depend only on Foundational; independent of each other (both edit `Program.cs` at different lines, so sequence T037 and T046)
- **US3 (Phase 5)**: depends on Foundational; it extends the T027 handler. Independent of US1/US2, except that T049 calls `/me` (needs T037), so run after US1 or drop that one assertion
- **US4 (Phase 6)**: depends on Foundational; manual validation uses `/me` (US1)
- **Polish (Phase 7)**: after all stories

### Within Each Story

Tests first (and failing) → request/response records → handler → middleware/endpoint → `Program.cs` wiring.

### Parallel Opportunities

- Setup: T002 ∥ T003
- Foundational: T005, T006, T007, T012, T013 together; then T008–T011; T014 ∥ T015 ∥ T016; T020 ∥ T021 after T019; T024 ∥ T025 ∥ T026 ∥ T030 ∥ T031 ∥ T031a
- US1: T032 ∥ T033 ∥ T034 ∥ T035
- US2: T038 ∥ T039 ∥ T040 ∥ T041 ∥ T042 ∥ T044
- US3: T047 ∥ T048 ∥ T049
- US4: T052 ∥ T055
- After Foundational, US1, US2 and US3 can proceed in parallel

---

## Parallel Example: User Story 2

```bash
Task: "MembershipAccessTests in tests/FrontBuddy.Application.Tests/TenantMemberships/MembershipAccessTests.cs"
Task: "ResolveClinicAccessQueryHandlerTests in tests/FrontBuddy.Application.Tests/Tenancy/ResolveClinicAccessQueryHandlerTests.cs"
Task: "TenantContextMiddlewareTests in tests/FrontBuddy.Api.Tests/Tenancy/TenantContextMiddlewareTests.cs"
Task: "TenantContext + RequireClinic metadata in src/FrontBuddy.Api/Tenancy/"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 + Phase 2 (includes the migration and core sign-in)
2. Phase 3: `/me`
3. Validate with T032–T034 plus a manual `/me` (needs US4's seed, or a `dotnet user-jwts` token for any identity)

### Incremental Delivery

1. Foundation → US1 (`/me`) → US2 (clinic scoping, the safety-critical piece) → US3 (sign-in hardening + guard) → US4 (seed + `.http`) → Polish
2. US2 should land before any clinic-scoped feature starts

---

## Notes

- Never edit `InitialIdentity` once it has been applied to any database; add a new migration instead
- No patient data is involved: retention and `/delete` are untouched (Constitution III)
- No prompt, tool or model changes: the eval suite does not apply

---

## Phase 9: Convergence

- [X] T072 Align the email length limit: `EmailAddress.MaximumLength` in `src/FrontBuddy.Domain/Users/EmailAddress.cs` is 254, but `Users.Email` is `nvarchar(200)` (`UserConfiguration.cs`, `InitialIdentity` migration, data-model.md). A 201–254 character email passes validation and the first sign-in then fails in `SaveChangesAsync` with a 500. Set the domain limit to 200 and add an `EmailAddressTests` case for 200 (accepted) and 201 (rejected) per FR-009 / data-model Users.Email (contradicts)
- [X] T073 Turn `DisplayName` (`src/FrontBuddy.Domain/Users/DisplayName.cs`), `ExternalIdentity` (`src/FrontBuddy.Domain/Users/ExternalIdentity.cs`) and `Name` (`src/FrontBuddy.Domain/Tenants/Name.cs`) into `sealed record` value objects with a private constructor, get-only properties and a static `Create` returning `Result<T>`. They should trim and reject blank or over-long values (DisplayName 200, Issuer 200, subject 250, Name 100, matching the configurations), with errors in `UserErrors`/`TenantErrors`. Update `SignInCommandHandler`, `DevelopmentSeeder` and the EF converters (`UserConfiguration.cs`, `TenantConfiguration.cs`). An over-long `name`/`sub`/`iss` claim must be rejected the same way as an invalid email, never a 500. Add domain and `SignInCommandHandlerTests` cases per Constitution VI (DDD: value objects validated in factories) / `.claude/rules/dotnet.md` Value objects (contradicts)
- [X] T074 Guard the user status transitions in `src/FrontBuddy.Domain/Users/User.cs`. `Suspend`, `Activate`, `Reactivate` and `Delete` always succeed today, so a Deleted user can be made Active again, and `Reactivate` duplicates `Activate`. Return a `UserErrors` failure for disallowed transitions (at least: nothing leaves Deleted), drop `Reactivate` if nothing uses it, and add `UserTests` cases per Constitution VI (DDD: invariants in aggregates) / `.claude/rules/dotnet.md` Domain-Driven Design (unrequested)
- [X] T075 Skip sign-in in `src/FrontBuddy.Api/Authentication/CurrentUserMiddleware.cs` for endpoints carrying `IAllowAnonymous` metadata. Today a request to `GET /api/v1/status` with a valid token creates a user as a side effect, and a suspended user's token gets 403 there. Add a `MeEndpointTests`/`BearerTokenTests` case: status plus a suspended user's token → not 403, and no user is created per FR-011 / FR-012 (contradicts)
- [X] T076 Remove the test-only `TenantContext.IsResolved` from `src/FrontBuddy.Api/Tenancy/TenantContext.cs`. Have `TenantContextMiddlewareTests` assert that reading `TenantId` throws `InvalidOperationException`, or that the next delegate was not called, per `.claude/rules/dotnet.md` Access modifiers ("never widen access for tests") (unrequested)
- [X] T077 Fix drift in `specs/001-identity-tenant-foundation/data-model.md`: the "Sign-in transitions" note says the handler calls `Create` and then `Activate(now)`, but the code calls `User.RecordSignIn` after `Create`. Also record the email limit chosen in T072 per plan: data-model reference (partial)

---

## Phase 10: Found by T060 (2026-11-01)

- [X] T078 Fix the parallel first sign-in race in `src/FrontBuddy.Application/Users/SignIn/SignInCommandHandler.cs`: when another request creates the same identity between the identity lookup and the email check, the email check returned 409 `User.EmailInUse`. On an email conflict or a unique violation, look the identity up again and sign in as that user (status still checked). Tests: `SignInCommandHandlerTests` same-identity-before-email-check → success, and a suspended winner → 403, using `InMemoryUserStore.BeforeNextEmailCheck`
- [X] T079 Stop EF Core logging failed saves (`CoreEventId.SaveChangesFailed`) in `src/FrontBuddy.Infrastructure/DependencyInjection.cs`: the SQL Server message quotes the duplicate key value (an email), breaking FR-021. Unique violations are still translated to `UniqueConstraintException` and other failures still propagate. Verified against the local database: 9 unique-index violations during the race, 0 `fail:` lines and no emails or names in the log

---

## Phase 11: Convergence

- [X] T080 Update the "Concurrent first sign-in" bullet of R11 in `specs/001-identity-tenant-foundation/research.md` to match `SignInCommandHandler` after T078: both an email conflict and a unique violation re-read by external identity; found → sign in as that user through the normal path (status checked, display name refreshed); not found → `UserErrors.EmailInUse` per plan: research R11 (partial)
- [X] T081 Add to R8 in `specs/001-identity-tenant-foundation/research.md` that EF Core's `SaveChangesFailed` log is switched off (`src/FrontBuddy.Infrastructure/DependencyInjection.cs`), because the SQL Server message quotes duplicate key values. Note the remaining risk: unhandled database errors are still logged in full by the exception handler, and the value-object length checks are what keep truncation errors out, per FR-021 (partial)
