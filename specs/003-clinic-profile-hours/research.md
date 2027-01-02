# Research: Clinic Profile and Opening Hours

Phase 0 decisions for [plan.md](plan.md). Each entry: Decision, Rationale, Alternatives considered.

## R1. Where the profile lives, and the clinic name

- **Decision**: A new `ClinicProfile` aggregate, one row per clinic (`TenantId` is its key), holds city, address, map link, phones, emergency number, urgent text and privacy link. The clinic name stays on `Tenant.Name` (one value, FR-002). Saving the profile updates both in one unit of work. The clinic name limit stays at the existing `Name.MaximumLength` (100); the spec's edge-case limit of 200 is corrected to 100.
- **Rationale**: `Tenant` is the identity/membership aggregate; knowledge fields will grow (country, translations) and do not belong in it. Keeping the name on `Tenant` means the sidebar, picker and `/me` need no change.
- **Alternatives**: all fields on `Tenant` (bloats the membership aggregate, every `/me` load reads them); a copy of the name on the profile (two sources of truth).

## R2. Time zone

- **Decision**: `Tenant.TimeZone` as a value object `ClinicTimeZone` holding an IANA id, validated with `TimeZoneInfo.TryFindSystemTimeZoneById`. `Tenant.Create` takes it; the migration sets `Europe/Kyiv` on existing rows. Read-only in the app (clarification Q2). The Hours API returns it; the app renders the subtitle as `<zone label> (UTC±h)`, using a translated label for known zones (`timeZones.Europe/Kyiv` → "Kyiv time" / "Час Києва") and the IANA id as fallback, and the offset for today from `Intl.DateTimeFormat(..., { timeZone, timeZoneName: 'shortOffset' })`.
- **Rationale**: IANA ids are what `Intl` and .NET (ICU, .NET 6+) both understand. The `mcr.microsoft.com/dotnet/aspnet:10.0` image is Debian-based with tzdata and ICU, so IANA lookups work in the container.
- **Alternatives**: Windows zone ids (not usable by the browser); a fixed UTC offset (wrong across DST).

## R3. Opening hours storage

- **Decision**: Two aggregates.
  - `WeeklySchedule` (table `ClinicWeeklySchedules`, key `TenantId`): seven day entries stored as one JSON column via EF Core 10 complex-type JSON mapping (`ComplexCollection(...).ToJson()`), plus `RowVersion` and `UpdatedOnUtc`.
  - `ScheduleException` (table `ClinicScheduleExceptions`): `Id`, `TenantId`, `Date` (`date`), `Name`, `IsClosed`, intervals as a JSON column, `RowVersion`, timestamps. Unique index `(TenantId, Date)`.
- **Rationale**: the weekly schedule is always read and saved whole (FR-015), so a JSON column avoids a child table and delete/insert churn. Exceptions are created, edited and deleted one at a time and need a unique date per clinic, so they are rows.
- **Fallback**: if complex JSON mapping of records misbehaves, a value converter with `System.Text.Json` plus a `ValueComparer` on the same `nvarchar(max)` column. Same schema, no migration change.
- **Alternatives**: interval rows per day (more joins and churn for no query need); one JSON blob for weekly plus exceptions (no unique date index, whole-blob conflicts).

## R4. Times and intervals

- **Decision**: Domain value object `TimeInterval` stores start and end as minutes after midnight (0–1440), so `24:00` is representable; `TimeOnly` cannot hold it. API and app use `"HH:mm"` strings with `"24:00"` allowed only as an end. Rules in the domain (`DailyHours.Create`): 5-minute steps; end after start; no overlap and no touching (a gap is required; touching intervals must be merged); 1–4 intervals for an open day, none for a closed day; sorted by start on save.
- **Rationale**: one invariant set reused by weekly days and exceptions; minutes are trivial to compare and serialise.
- **Alternatives**: `TimeOnly` + "ends at midnight" flag (awkward); allowing touching intervals (meaningless split, confuses the timeline).

## R5. Phones, emergency number, links

- **Decision**: Value objects in the Domain:
  - `PhoneNumber`: strip spaces, `-`, `(`, `)`, `.`; must match E.164 `^\+[1-9]\d{7,14}$`; stored normalised. The app shows `+380` numbers grouped `+380 XX XXX XX XX` and others as stored.
  - `EmergencyNumber`: `^\d{2,6}$`.
  - `HttpsUrl`: `Uri.TryCreate(Absolute)`, scheme `https`, host present, ≤ 2,000 chars.
  - Bounded texts: `City` (100), `Address` (300), `UrgentMessage` (1,000), `ExceptionName` (100), all trimmed, empty after trim = missing.
- **Rationale**: no phone library: a regex on E.164 is enough for a pilot in Ukraine and keeps Principle VII (no new dependency without measured need). Normalised numbers are what the bot will later put in `tel:` links.
- **Alternatives**: `libphonenumber-csharp` (accurate per-country rules; deferred until a clinic outside UA or bad data shows the need); storing the text as typed (inconsistent data for the bot).

## R6. Per-field validation errors

- **Decision**: Add `ValidationError` to `Domain/Abstractions`: an `Error` with code `Validation.Failed` and a list of `FieldError(string Field, string Code)`. `Error` becomes a non-sealed record so `ValidationError` can derive from it. Handlers build every value object, collect failures with their field path (e.g. `receptionPhone`, `days[2].intervals[1]`), and return one `ValidationError`. `ResultExtensions.ToProblem` adds `errors: [{ field, code }]` to the ProblemDetails when the error is a `ValidationError`. Codes are stable strings (e.g. `Phone.Invalid`, `Hours.Overlap`); the app translates them.
- **Rationale**: FR-014 needs every invalid field marked at once; the existing single-code problem shape stays for other errors.
- **Alternatives**: FluentValidation (new dependency, duplicates the value objects); first-error-only (fails FR-014).

## R7. Role check (Owner/Administrator only)

- **Decision**: The permission lives in the Domain: `ClinicPermissions.CanManageKnowledge(MembershipRole)` (true for Owner, Administrator). The API enforces it in one shared place: an endpoint filter added by `.RequireClinicPermission(ClinicPermission.ManageKnowledge)` on the knowledge route group, running after `TenantContextMiddleware` resolved the role. Denied → 403 ProblemDetails with code `Membership.PermissionDenied`, which the app (feature 002) already treats as "No access" (not "clinic lost", which is only `Tenant.ClinicNotAccessible`).
- **Rationale**: mirrors `RequireClinic()`; handlers stay free of role checks; one test covers every endpoint in the group.
- **Alternatives**: role checks in each handler (repeated, easy to forget); ASP.NET authorization policies (roles are per clinic, not claims, so a custom requirement would still need `ITenantContext`).

## R8. Optimistic concurrency

- **Decision**: SQL Server `rowversion` on `ClinicProfile`, `WeeklySchedule` and `ScheduleException`, exposed as an opaque base64 `version` string. Reads return it; saves send it back in the body (`DELETE` in `?version=`; the query carries no tenant data). The handler compares it with the loaded row first (fast path), and the repository sets it as the row's original value so a race between load and save is still caught. `DbUpdateConcurrencyException` becomes `ConcurrencyConflictException` (Application abstraction, like `UniqueConstraintException`) and the handler returns 409 with code `Knowledge.VersionConflict`. A profile save also changes the tenant row (name); the profile version guards the whole save because only this endpoint renames a clinic.
- **Creating**: a profile or weekly schedule that does not exist yet is saved with `version: null`; if one appeared meanwhile, the insert hits the primary key → 409 `Knowledge.VersionConflict`.
- **Rationale**: FR-016 with zero extra infrastructure; rowversion is updated by SQL Server on every write.
- **Alternatives**: `If-Match`/ETag headers (more plumbing in the Angular services, no gain for one SPA client); last-write-wins (violates SC-004).

## R9. Duplicate exception dates

- **Decision**: The handler checks for an existing exception on the date (clean 409 `ScheduleException.DuplicateDate`), and the unique index `(TenantId, Date)` catches races via `UniqueConstraintException` → same code. Status 409, distinct from `Knowledge.VersionConflict`; the app shows the date message on the date field.
- **Alternatives**: 400 validation (it depends on other rows, not the input alone).

## R10. "Today" and past exceptions

- **Decision**: The handler computes "today" from `TimeProvider` in the clinic's time zone. New exceptions must be today or later; editing a past exception is allowed (spec Edge Cases). `GET` returns all exceptions from 12 months ago onward; the app lists from today and marks the calendar for any month shown.
- **Rationale**: bounded payload, calendar history for recent months; no paging needed at clinic scale (tens per year).

## R11. Seed data

- **Decision**: Extend `DevSeedData` with Ternopil and Lviv profiles (sample values as in the artboards, phones normalised), `Europe/Kyiv`, Ternopil weekly schedule as in `KnowledgeHours.dc.html` (Mon–Fri 09:00–20:00 with Wednesday 09:00–13:00 + 14:00–20:00, Sat 09:00–15:00, Sun closed) and four exceptions relative to the current year (sanitary day, training, Christmas, short day), Lviv Mon–Fri 09:00–18:00. `DevelopmentSeeder` inserts each part only when missing, as it does now (FR-030).

## R12. Web app structure and components

- **Decision**:
  - `features/knowledge` becomes a layout route: `KnowledgePageComponent` (heading, subtitle, "Saved · time ago", PrimeNG `Tabs` with router links for **Clinic profile** and **Opening hours**) and child routes `profile` (default) and `hours`.
  - Forms use Signal Forms (`@angular/forms/signals`) with schema validators for required/format (immediate feedback only); the API's `errors[]` are mapped onto the same fields after a save attempt. Interval-overlap checks run in a pure function so the timeline and the save button react immediately.
  - PrimeNG: `InputText`, `IconField`/`InputIcon` (map and shield icons), `Textarea`, `ToggleSwitch` (day open), `InputMask` `99:99` for times (so `24:00` is possible, unlike `DatePicker` time-only), `DatePicker` inline with a date template for the exceptions calendar, `Dialog` for add/edit exception, `Button`, `Tag` ("Ready" / "Required for go-live"), `Skeleton`, `Message`, `Toast`, `ConfirmDialog` (unsaved changes, delete exception). Icons from Lucide. Colours via the PrimeNG preset and `tokens.css` only.
  - Unsaved changes: a `canDeactivate` guard on both child routes (covers tab change, nav, and "Switch clinic", which is a router link) asks via `ConfirmationService`; a `window:beforeunload` host listener covers reload/close.
  - The "Discard changes / Save" bar (clarification Q1) is one shared presentational component in `features/knowledge/components`, shown only while the form is dirty.
  - After a profile save that changed the name, `SessionService.reload()` refreshes `/me` so the sidebar shows the new name.
- **Rationale**: follows `src/FrontBuddy.UI/CLAUDE.md` (PrimeNG for components, Tailwind for layout, Signal Forms, lazy feature, API calls in feature services).
- **Note on duplicated rules**: the root `CLAUDE.md` says the UI duplicates no business rules. The client-side checks are feedback only; the API is the authority (SC-003) and its field errors are always shown. Overlap and format checks are kept as small pure functions with tests so drift is visible.

## R13. Relative "Saved · 2 min ago"

- **Decision**: A small `shared/pipes/time-ago.pipe.ts` using `Intl.RelativeTimeFormat` in the active Transloco language, refreshed every 30 s by a shared signal timer. Value = the open tab's `updatedOnUtc` from the API, updated after each save. Hidden when the data has never been saved.

## R14. Testing approach

- **Decision**:
  - Domain: unit tests for every value object and `DailyHours` rules (`tests/FrontBuddy.Application.Tests/Domain`).
  - Application: handler tests with in-memory fakes of the new repositories (role-free; tenancy via `ITenantContext` fake), including conflict, duplicate date and validation aggregation.
  - API: `ApiFactory` tests for every endpoint: 400/403 (`Tenant.ClinicNotAccessible`), 403 (`Membership.PermissionDenied`) for Receptionist and Viewer, 409, and that a clinic id in body or query is ignored. New in-memory repository fakes registered in `ApiFactory`.
  - Persistence (rowversion, unique index, JSON mapping) is verified through the quickstart against local SQL Server; no SQL test container is added (Principle VII).
  - UI: Vitest specs for services (`HttpTestingController`), pure validators, the unsaved-changes guard, key components with axe checks in both themes and languages.
