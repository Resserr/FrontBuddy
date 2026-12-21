# Data Model: Identity and Tenant Foundation

All tables are created by migration `InitialIdentity`. Enums are stored as `nvarchar(20)` strings ([research.md](research.md) R11). Timestamps are UTC `datetime2`.

## Tenant (`Tenants`)

A clinic. Platform-level aggregate root; owns memberships.

| Field | Type | Rules |
|---|---|---|
| Id | Guid (PK) | |
| Name | nvarchar(100) | required; trimmed, not blank, max 100 (`Name.Create`, `TenantErrors.InvalidName`) |
| Status | TenantStatus | `Active`, `Inactive`, `InProgress`, `Removed`. `Create` → Active |
| CreatedOnUtc | datetime2 | required |
| UpdatedOnUtc | datetime2? | |

State changes added here: `BeginOnboarding(now)` → InProgress (used by the seed). Other transitions are out of scope.

`AddMember(userId, role, now)`: rejects a second membership for the same **UserId** (fixes the current id comparison bug), returning `TenantErrors.MemberAlreadyExists`.

## User (`Users`)

A staff person or platform operator. **Not clinic-owned** (a user spans clinics), so no `TenantId`.

| Field | Type | Rules |
|---|---|---|
| Id | Guid (PK) | |
| ExternalIdentity_Issuer | nvarchar(200) | required; not blank, max 200 (`ExternalIdentity.Create`) |
| ExternalIdentity_UserId | nvarchar(250) | required (the `sub` claim); not blank, max 250. Either part invalid → `UserErrors.InvalidExternalIdentity` |
| Email | nvarchar(200) | required; trimmed + lower-cased by `EmailAddress`, max 200 to fit the column |
| DisplayName | nvarchar(200) | required; trimmed, not blank, max 200 (`DisplayName.Create`, `UserErrors.InvalidDisplayName`) |
| Status | UserStatus | `Created`, `Active`, `Suspended`, `Deleted`. Deleted is final: `Activate`, `Suspend` and `Delete` on a Deleted user return `UserErrors.Deleted` |
| PlatformRole | PlatformRole | **new**. `None`, `Admin`. DB default `'None'`; `Create` → None |
| CreatedOnUtc | datetime2 | required |
| UpdatedOnUtc | datetime2? | |

**Indexes**
- `UX_Users_ExternalIdentity`: unique (ExternalIdentity_Issuer, ExternalIdentity_UserId) (FR-003)
- `UX_Users_Email`: unique (Email) (FR-004). SQL Server's default collation is case-insensitive, and values are already normalised

**Sign-in transitions** (`SignInCommandHandler`, FR-009/009a/012/012a)

| Found? | Stored status | Result |
|---|---|---|
| Any | — | invalid email, display name or external identity → Validation error (400), nothing written |
| No, email free | — | create: status **Active**, PlatformRole None |
| No, email used | — | `UserErrors.EmailInUse` (409), nothing written |
| Yes | Created | → Active (via `RecordSignIn`); proceed |
| Yes | Active | proceed |
| Yes | Suspended / Deleted | `UserErrors.NotActive` (403), nothing written |

On proceed, `User.RecordSignIn(displayName, now)` rejects Suspended/Deleted, activates a Created user and updates the display name only if it differs. The email is never changed; a differing provider email logs a warning by `UserId`. Saved only if something changed.

Note: `User.Create` keeps setting status `Created` (future invites rely on it). The sign-in handler calls `Create` and then `RecordSignIn(displayName, now)` before saving, so a sign-in-created user is persisted as Active.

Domain additions: `PlatformRole` enum, `GrantPlatformAdmin(now)` (seed only for now), `RecordSignIn`, `Delete`, `Create` overload with explicit id. `Suspend`/`Activate`/`Delete` share one guarded status change; the old `Reactivate` was removed (`Activate` covers Suspended → Active).

## TenantMembership (`TenantMemberships`)

Links one user to one clinic. Clinic-owned: carries `TenantId`.

| Field | Type | Rules |
|---|---|---|
| Id | Guid (PK) | |
| TenantId | Guid (FK → Tenants, Restrict) | required |
| UserId | Guid (FK → Users, Restrict) | required |
| Role | MembershipRole | `Owner`, `Administrator`, `Receptionist`, `Viewer`. Never gains a platform value (FR-006) |
| Status | MembershipStatus | `Created` (invited), `Active`, `Inactive` (deactivated), `Deleted` |
| CreatedOnUtc | datetime2 | required |
| UpdatedOnUtc | datetime2? | |

**Indexes**: `UX_TenantMemberships_TenantId_UserId` unique (FR-005); `IX_TenantMemberships_UserId` (lookups by user).

Domain additions: `Activate(now)` and `Deactivate(now)` are `internal`, reached only through `Tenant.ActivateMember` / `Tenant.DeactivateMember` (seed only for now).

## Access rule (Domain, `MembershipAccess`)

```
IsAccessible(membershipStatus, tenantStatus) =
    membershipStatus == Active && tenantStatus in { Active, InProgress }
```

Used by both "who am I" (filter the list) and clinic resolution (accept or reject). Clinic resolution additionally requires the user to have passed sign-in (status Active), which `CurrentUserMiddleware` guarantees before tenant resolution runs.

## Read model (Application, `IUserMembershipReader`)

`MembershipView(Guid TenantId, string TenantName, TenantStatus TenantStatus, MembershipStatus MembershipStatus, MembershipRole Role)`

- `GetForUserAsync(userId, ct)` → all memberships of a user joined with their tenant (no filtering)
- `GetForUserAndTenantAsync(userId, tenantId, ct)` → `MembershipView?`

Implemented in Infrastructure as no-tracking queries.

## Patient-data coverage

None of these tables holds patient data, so retention jobs and `/delete` are not affected (Constitution III).
