# Feature Specification: Identity and Tenant Foundation

**Feature Branch**: `001-identity-tenant-foundation`

**Created**: 2026-10-25

**Status**: Draft

**Input**: User description: "Identity and tenant foundation (backend only, no UI). DB: create the initial EF migration for Tenant, User, TenantMembership. Add PlatformRole (enum: None, Admin; default None, stored as string) to User. Unique index on User external identity (Issuer + UserId) and on Email; unique index on TenantMembership (TenantId, UserId). Reference Microsoft.EntityFrameworkCore.Design from FrontBuddy.Api so migrations run. Auth: dev-only fake sign-in behind a config flag that only works in the Development environment, behind an abstraction so Entra External ID can replace it later without touching handlers. On first sign-in, find or create the User by external identity. Tenant context: ICurrentUser and ITenantContext in Application. The selected clinic is sent in a request header and must match one of the user's active memberships, otherwise 403. Never read a tenant ID from body or query. Platform access comes only from User.PlatformRole, never from MembershipRole. Endpoint: GET /api/v1/me returning the user, platformRole and active memberships (tenant id, tenant name, role). Dev seed: one dev user with PlatformRole Admin and memberships in two clinics with different roles, Development only. Tests: handler tests for /me, and tests that a non-member is rejected and that a suspended user or deactivated membership is rejected."

## Clarifications

### Session 2026-10-25

- Q: The clinic selection header conflicts with the literal wording of Constitution I. How is it resolved? → A: Constitution amended to 1.0.1. The client MAY name which of its memberships to use in a single dedicated header (`X-Clinic-Id`). The server verifies it against active memberships on every request, in one shared place (middleware or pipeline, never in handlers), and takes tenant and role only from the stored membership.
- Q: Which clinic statuses are accessible? → A: Active and InProgress (onboarding). Inactive and Removed clinics are rejected with 403.
- Q: When the development sign-in is enabled, how does a developer choose which identity they are signed in as? → A: A dev-only `X-Dev-User` request header carries the identity. With no header the request is unauthenticated (401), same as real auth, so the UI's sign-in and 401 handling can be tested in development. A `.http` file ships with the seeded admin's header as an example.
- Q: When a returning user signs in and their email or display name from the identity provider has changed, should the stored user record be updated? → A: Refresh the display name on each sign-in. Keep the stored email; if the provider's email differs, log a warning carrying the user id only.
- Q: Should every clinic-access rejection return the same 403 response, so a caller can't tell whether a clinic exists, is deactivated, or simply isn't theirs? → A: Yes. One identical 403 body for every clinic-selection rejection; the specific reason is logged with user id and tenant id only.
- Q: If sign-in finds an existing user whose status is Created (set up ahead of time but never signed in), should that sign-in activate them, or be rejected? → A: Activate. The first successful sign-in moves a Created user to Active, then the request proceeds. Suspended and Deleted users are still rejected.

## Scope

Backend only. No web UI, no invitations, no tenant creation endpoints, no real identity provider integration. This feature delivers the persisted identity model, a development-only sign-in, server-side tenant resolution, a "who am I" endpoint, and a development seed so later features (knowledge, inbox, settings) have an authenticated, tenant-scoped caller to build on.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Staff member sees who they are and which clinics they can work in (Priority: P1)

A signed-in staff member asks the system "who am I?". The system answers with their identity (id, email, display name), their platform role, and the list of clinics where their membership is active, each with the clinic's id, name and the member's role there. The future web app uses this to show a clinic picker and to decide which screens to offer.

**Why this priority**: every later screen and endpoint depends on knowing the caller and their clinics. Without this, nothing tenant-scoped can be built or tested.

**Independent Test**: sign in as the seeded dev user, request "who am I", and verify the response lists exactly the user's two active memberships with the correct roles and a platform role of Admin.

**Acceptance Scenarios**:

1. **Given** an active user with active memberships in clinics A (Owner, Active) and B (Receptionist, InProgress), **When** they request "who am I", **Then** the response contains their id, email, display name, platform role, and exactly two memberships: A/Owner and B/Receptionist, each with tenant id and tenant name.
2. **Given** a user with one active membership and one deactivated membership, **When** they request "who am I", **Then** only the active membership is listed.
3. **Given** a user with no memberships, **When** they request "who am I", **Then** the response succeeds with an empty membership list.
4. **Given** a user whose platform role is None and who is Owner in a clinic, **When** they request "who am I", **Then** the platform role is reported as None (clinic ownership never implies platform access).
5. **Given** an unauthenticated caller, **When** they request "who am I", **Then** the request is rejected as unauthenticated (401).
6. **Given** a suspended user, **When** they request "who am I", **Then** the request is rejected as forbidden (403).

---

### User Story 2 - Requests are scoped to a clinic the caller actually belongs to (Priority: P1)

When a staff member works in a clinic, every clinic-scoped request carries their chosen clinic in the `X-Clinic-Id` request header. The server accepts it only if it matches one of the caller's active memberships, and from then on the request's clinic and the caller's role in it come from the stored membership, never from anything else the client sent.

**Why this priority**: tenant isolation is non-negotiable (Constitution I). A wrong clinic context leaks patient data between clinics.

**Independent Test**: exercise the tenant-resolution step with a member, a non-member, a deactivated membership, a suspended user, a missing header and a malformed header, and verify each outcome without any feature endpoint.

**Acceptance Scenarios**:

1. **Given** an active user with an active membership in clinic A, **When** a clinic-scoped request selects clinic A, **Then** the request proceeds with clinic A as the tenant and the user's stored role in A.
2. **Given** an active user with no membership in clinic C, **When** a clinic-scoped request selects clinic C, **Then** the request is rejected with 403 and no clinic data is read.
3. **Given** a user whose membership in clinic A is deactivated (or only invited, not yet accepted), **When** a clinic-scoped request selects clinic A, **Then** the request is rejected with 403.
4. **Given** a suspended user with an otherwise active membership in clinic A, **When** a clinic-scoped request selects clinic A, **Then** the request is rejected with 403.
5. **Given** a clinic-scoped request, **When** the clinic selection header is missing or not a valid clinic identifier, **Then** the request is rejected with 400.
6. **Given** a request whose body or query string contains a tenant identifier, **When** the request is processed, **Then** that value is never used to determine the tenant.
7. **Given** an active user with an active membership in clinic D, which is onboarding (InProgress), **When** a clinic-scoped request selects clinic D, **Then** the request proceeds.
8. **Given** an active user with an active membership in clinic E, which is Inactive or Removed, **When** a clinic-scoped request selects clinic E, **Then** the request is rejected with 403.
9. **Given** the rejections in scenarios 2, 3 and 8, and a selection of a clinic id that does not exist, **When** their responses are compared, **Then** status, body and headers are identical.

---

### User Story 3 - Developer signs in locally without a real identity provider (Priority: P2)

A developer running the API locally enables a development sign-in via configuration and calls the API as a chosen dev identity, given in the `X-Dev-User` request header. A request without that header is unauthenticated, exactly as it would be with real sign-in. On the first request from an identity the system has never seen, it creates the user record; on later requests it finds the same record. Outside the Development environment the development sign-in cannot be enabled, whatever the configuration says.

**Why this priority**: needed to exercise Stories 1 and 2 before real identity (Entra External ID) is wired in, but it is scaffolding, not product value.

**Independent Test**: start the API in Development with the flag on, call "who am I" with the dev identity, and verify a user exists; repeat and verify no duplicate is created. Start in a non-Development environment with the flag on and verify development sign-in is refused.

**Acceptance Scenarios**:

1. **Given** the Development environment with the development sign-in enabled, **When** a request presents a dev identity never seen before, **Then** a user is created with platform role None, status Active, and that identity, and the request is authenticated as that user.
2. **Given** a dev identity that already has a user, **When** another request presents it, **Then** the existing user is used and no new user is created.
3. **Given** an existing user, **When** they sign in with a different display name, **Then** the stored display name is updated to the new value.
4. **Given** an existing user, **When** they sign in with a different email, **Then** the stored email is unchanged, the sign-in succeeds, and a warning is logged with the user id only (no email values).
5. **Given** an existing user in status Created, **When** they sign in, **Then** their status becomes Active and the request proceeds.
6. **Given** a non-Development environment with the development sign-in flag set to on, **When** the application starts, **Then** startup fails with a clear configuration error (development sign-in is never active outside Development).
7. **Given** the Development environment with the flag off, **When** a request presents an `X-Dev-User` header, **Then** the header is ignored and the request is unauthenticated (401).
8. **Given** a first sign-in whose email is already used by a different user (different external identity), **When** the request is processed, **Then** no user is created and the request is rejected (409) without revealing the other account.
9. **Given** the Development environment with the development sign-in enabled, **When** a request has no `X-Dev-User` header, **Then** it is rejected with 401.
10. **Given** the Development environment with the development sign-in enabled, **When** the `X-Dev-User` header is malformed (e.g. missing subject or email), **Then** it is rejected with 401 and no user is created.
11. **Given** the API project, **When** a developer opens the shipped `.http` file, **Then** it contains a ready-to-send "who am I" request with the seeded admin's `X-Dev-User` header (and an example clinic-scoped header using a seeded clinic id).

---

### User Story 4 - Developer gets a ready-to-use local dataset (Priority: P3)

When the API starts in Development against an empty local database, it seeds one dev user with platform role Admin and active memberships in two clinics with different roles, so Stories 1 and 2 can be tried immediately.

**Why this priority**: convenience; removes manual setup for every developer session.

**Independent Test**: start the API in Development against an empty database, sign in as the seeded dev user, and verify "who am I" shows Admin plus two memberships with different roles.

**Acceptance Scenarios**:

1. **Given** Development and an empty database, **When** the API starts, **Then** one dev user (platform role Admin) and two clinics exist, with the user an active Owner in one and an active Receptionist in the other.
2. **Given** the seed already ran, **When** the API starts again, **Then** no duplicate users, clinics or memberships are created.
3. **Given** any non-Development environment, **When** the API starts, **Then** no seed data is written.

---

### Edge Cases

- A user's only memberships are all deactivated: "who am I" succeeds with an empty list; every clinic-scoped request is 403.
- A membership is in status Created (invited, not accepted): treated as not active, excluded from "who am I" and rejected for tenant selection.
- A membership is active but the clinic is Inactive or Removed: excluded from "who am I" and rejected with 403 for tenant selection. A clinic that is onboarding (InProgress) is accessible.
- The same membership pair (clinic, user) is inserted twice: the store rejects the duplicate.
- Two users with the same external identity (issuer + subject), or the same email: the store rejects the duplicate.
- Email casing differs between sign-ins (`Anna@Clinic.ua` vs `anna@clinic.ua`): treated as the same email, no mismatch warning.
- A returning user's provider email changes: the stored email is kept and a mismatch warning is logged by user id. Changing a stored email is a later, explicit operation.
- A caller selects a clinic id that does not exist: the same 403 as a non-member, never 404.
- A platform Admin selects a clinic where they have no membership: 403. Platform role grants no clinic access in this feature.
- The clinic header is present on "who am I": ignored; "who am I" is not clinic-scoped.
- A user is suspended between two requests: the next request is rejected; status is checked on every request, not cached in the sign-in.

## Requirements *(mandatory)*

### Functional Requirements

**Identity data**

- **FR-001**: The system MUST persist tenants (clinics), users and tenant memberships, with the schema created by a versioned migration that can be applied to an empty database.
- **FR-002**: Each user MUST have a platform role with values None or Admin, defaulting to None, stored in readable (name) form.
- **FR-003**: A user's external identity (issuer + subject) MUST be unique across all users.
- **FR-004**: A user's email MUST be unique across all users, compared case-insensitively (stored normalised).
- **FR-005**: A (clinic, user) membership pair MUST be unique.
- **FR-006**: Clinic roles (Owner, Administrator, Receptionist, Viewer) MUST remain separate from the platform role. No platform-level value may be added to clinic roles, and no clinic role may grant platform access.

**Authentication**

- **FR-007**: Authentication MUST sit behind an abstraction that yields the caller's external identity (issuer, subject, email, display name), so a real identity provider can replace the development sign-in without changing any use-case handler.
- **FR-008**: The development sign-in MUST be usable only when the application runs in the Development environment AND it is explicitly enabled in configuration. If it is enabled in any other environment, the application MUST refuse to start.
- **FR-008a**: The development sign-in MUST take the caller's identity (subject, email, display name) only from the `X-Dev-User` request header and assign it a fixed development issuer. A missing or malformed header MUST result in 401. There is no default or fallback identity. When the development sign-in is not active, the header MUST be ignored.
- **FR-009**: On an authenticated request, the system MUST find the user by external identity, or create one (platform role None, status Active) if none exists.
- **FR-009a**: For an existing user, the system MUST update the stored display name when the provider's value differs. It MUST NOT change the stored email. If the provider's email differs from the stored one, it MUST log a warning that carries the user id only. The email conflict in FR-010 therefore arises only at first sign-in.
- **FR-010**: If first sign-in would create a user whose email belongs to another user, the system MUST NOT create or link the user and MUST reject the request with a conflict that does not reveal the other account.
- **FR-011**: Requests without valid authentication MUST be rejected with 401 on every endpoint except the existing status/health endpoint.
- **FR-012**: Requests from a Suspended or Deleted user MUST be rejected with 403 on every authenticated endpoint, checked on every request.
- **FR-012a**: When sign-in finds an existing user in status Created, the system MUST change the status to Active (recording the update time) and let the request proceed. No other status changes happen during sign-in.

**Current user and tenant context**

- **FR-013**: Use-case handlers MUST obtain the caller only through a current-user abstraction (user id, platform role) and the clinic only through a tenant-context abstraction (tenant id, membership role), both defined in the application layer.
- **FR-014**: Clinic-scoped requests MUST carry the selected clinic id in the `X-Clinic-Id` request header, and in no other request header. A missing or malformed header MUST be rejected with 400.
- **FR-015**: The selected clinic MUST match one of the caller's active memberships: membership Active, clinic Active or InProgress. Otherwise the request MUST be rejected with 403 before any clinic data is read. The check MUST run on every clinic-scoped request.
- **FR-015a**: The membership check MUST run in one shared place in the request pipeline. Individual handlers and endpoints MUST NOT perform or bypass it; they only read the resolved tenant context.
- **FR-015b**: Every clinic-selection rejection (clinic does not exist, no membership, membership not Active, clinic Inactive or Removed) MUST return an identical 403 response (same status, body and headers), so the caller cannot tell the cases apart. The specific reason MUST be logged with user id and tenant id only.
- **FR-016**: The tenant id MUST NOT be read from the request body or query string anywhere in the system. After validation, the tenant id and role MUST come from the stored membership.
- **FR-017**: Platform access decisions MUST use only the user's platform role.

**"Who am I"**

- **FR-018**: The system MUST expose `GET /api/v1/me`, returning the caller's user id, email, display name, platform role, and active memberships, each with tenant id, tenant name and role.
- **FR-019**: "Who am I" MUST list only memberships that are Active in clinics that are Active or InProgress, and MUST NOT require a clinic selection.

**Development seed**

- **FR-020**: In Development only, the system MUST seed one dev user with platform role Admin and active memberships in two clinics with different roles (Owner and Receptionist). Seeding MUST be idempotent and MUST NOT run in any other environment. The seeded user's identity and the seeded clinic ids MUST be fixed values, so they match the `X-Dev-User` and `X-Clinic-Id` examples in the shipped `.http` file.
- **FR-020a**: The repository MUST include a `.http` file for the API with a "who am I" request that sends the seeded admin's `X-Dev-User` header, so a developer can call the API without composing headers by hand.

**Privacy**

- **FR-021**: Logs and traces produced by sign-in, user creation and tenant resolution MUST contain identifiers only (user id, tenant id), never emails or names.

**Tests**

- **FR-022**: Automated tests MUST cover: the "who am I" handler (memberships filtered correctly, platform role reported); rejection of a non-member's clinic selection; rejection of a suspended user; rejection of a deactivated membership.

### Key Entities

- **Tenant (clinic)**: a customer clinic. Id, name, status (Active, Inactive, InProgress, Removed), created/updated timestamps. Owns memberships.
- **User**: a staff person or platform operator. Id, external identity (issuer + subject, unique), email (unique, normalised), display name, status (Created, Active, Suspended, Deleted), platform role (None, Admin), created/updated timestamps. Not clinic-owned: one user can belong to many clinics.
- **TenantMembership**: links one user to one clinic with a clinic role (Owner, Administrator, Receptionist, Viewer) and status (Created = invited, Active, Inactive = deactivated, Deleted). Unique per (clinic, user). Carries `TenantId`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer with a fresh clone and an empty local database can start the API and get a correct "who am I" answer for the seeded dev user in under 5 minutes, using the shipped `.http` file and no manual data setup.
- **SC-002**: 100% of the tenant-isolation test cases (non-member, deactivated or invited membership, Inactive or Removed clinic, nonexistent clinic, suspended user, missing/malformed header) are rejected with the expected status, and none reads clinic data. All clinic-selection 403 responses are identical.
- **SC-003**: Zero code paths read a tenant id from a request body or query string (verified by review and search at plan/analyze time).
- **SC-004**: Replacing the development sign-in with a real identity provider later requires changes only to authentication wiring, with zero changes to use-case handlers (verified at plan time by the location of the abstraction).
- **SC-005**: Starting the application outside Development with development sign-in enabled fails 100% of the time.
- **SC-006**: Repeated sign-ins with the same identity never create more than one user.

## Assumptions

- "Active" for a membership means status Active in a clinic whose status is Active or InProgress. Created (invited), Inactive and Deleted memberships are not active, and neither are memberships in Inactive or Removed clinics.
- A user created by first sign-in starts as Active. A pre-existing Created user (e.g. from future invites) is activated by their first sign-in. Suspension and deletion are set by other means (direct data change for now); no endpoints for them in this feature.
- Status codes: 401 unauthenticated, 403 suspended/non-member/inactive membership/Inactive or Removed clinic, 400 missing or malformed clinic header, 409 email conflict on first sign-in.
- Platform Admin gets no implicit access to clinics in this feature. Cross-tenant platform operations come later, audited, per Constitution I.
- The development sign-in identifies the caller only from the `X-Dev-User` header; the header's exact encoding of subject, email and display name is a planning decision. It uses a fixed dev issuer so dev users never collide with real identities.
- No clinic-scoped business endpoint is added here. Tenant resolution is verified through tests and is ready for the first clinic-scoped feature.
- Users and memberships hold staff data, not patient data, so patient retention and `/delete` do not apply. TenantMembership carries `TenantId`. User is platform-level by design (a user spans clinics).
- Delivery constraints from the request, kept for the plan: EF Core migration in Infrastructure; `Microsoft.EntityFrameworkCore.Design` referenced from the Api project; first test project(s) under `tests/` added to the solution.
- The existing entity configurations store enums as integers. Only the platform role is required to be stored as a string; whether to convert other enums is a planning decision (no applied migrations exist yet, so changing now is free).
