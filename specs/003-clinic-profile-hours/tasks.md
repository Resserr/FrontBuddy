---

description: "Task list for Clinic Profile and Opening Hours"
---

# Tasks: Clinic Profile and Opening Hours

**Input**: Design documents from `specs/003-clinic-profile-hours/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Requested. The root `CLAUDE.md` requires tests for new handlers and domain logic, and `src/FrontBuddy.UI/CLAUDE.md` requires tests for new services and components with logic plus axe checks. Backend: xUnit v3 in `tests/FrontBuddy.Application.Tests` (domain + handlers through `TestApplication`/`ISender` with in-memory fakes and `FakeTimeProvider`) and `tests/FrontBuddy.Api.Tests` (`ApiFactory`, `TestAuthHandler`, `FakeUserMembershipReader`). UI: Vitest specs next to the file, `getTranslocoTestingModule()` from `@testing/transloco-testing`, `HttpTestingController`, `expectNoAxeViolations` from `@testing/axe`.

**Organization**: Grouped by user story (US1–US6 from spec.md), in priority order: US1, US2, US4 (P1), US3, US5 (P2), US6 (P3).

**Conventions**:
- Backend: Domain entities with private ctor + static `Create`, value objects as `sealed record` with `Create` returning `Result<T>`, `<Aggregate>Errors` static classes; handlers `internal sealed` implementing `ICommandHandler`/`IQueryHandler` returning `Result<T>`; tenant only from `ITenantContext.TenantId`; endpoints as `Map…` extension methods with no logic; `TreatWarningsAsErrors` is on.
- UI (paths under `src/FrontBuddy.UI/`): standalone components (no `standalone: true`, no explicit OnPush), `inject()`, `@Service()` for root singletons, signals/`computed()`, `input()`/`output()`/`model()`, native control flow, Signal Forms (`@angular/forms/signals`), PrimeNG components, Tailwind for layout only, `--fb-*` tokens / PrimeNG preset (no hex), Lucide icons, Transloco keys for every text, aliases `@core/`, `@shared/`, `@testing/`. Match the named artboard in `docs/design/source/` (uk copy verbatim, en written to match); do not copy its HTML.
- Migrations: the plan named one migration; tasks split it into one per story (`AddClinicTimeZone`, `AddClinicProfiles`, `AddClinicWeeklySchedules`, `AddClinicScheduleExceptions`) so each story ships alone. Never edit an applied migration.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1–US6 from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Shared error shape, translation scaffolding

- [X] T001 Make `Error` non-sealed (`public record Error(...)`) in `src/FrontBuddy.Domain/Abstractions/Error.cs` and add `src/FrontBuddy.Domain/Abstractions/ValidationError.cs`: `public sealed record FieldError(string Field, string Code)` and `public sealed record ValidationError(IReadOnlyList<FieldError> Errors) : Error("Validation.Failed", "One or more fields are invalid.", ErrorType.Validation)`; add a small `ValidationErrorBuilder` (`Add(string field, Error error)`, `Add(string field, Result result)`, `HasErrors`, `Build()`) in the same folder (research R6)
- [X] T002 [P] In `src/FrontBuddy.Api/Endpoints/ResultExtensions.cs`, when the error is a `ValidationError`, add extension `errors` = array of `{ field, code }` (camelCase) to the ProblemDetails; keep this the only status mapping place. Add `tests/FrontBuddy.Api.Tests/Endpoints/ResultExtensionsTests.cs` covering a plain error (no `errors`) and a `ValidationError` (body has `code: "Validation.Failed"` and both field errors)
- [X] T003 [P] Add `src/FrontBuddy.Application/Abstractions/Data/ConcurrencyConflictException.cs` (mirrors `UniqueConstraintException`) and, in `src/FrontBuddy.Infrastructure/Persistence/FrontBuddyDbContext.cs` `SaveChangesAsync`, catch `DbUpdateConcurrencyException`, call `ChangeTracker.Clear()`, throw `ConcurrencyConflictException` (research R8)
- [X] T004 [P] Add the shared Knowledge translation skeleton to `src/FrontBuddy.UI/public/i18n/uk.json` and `en.json`: `knowledge.subtitle` ("Усе, що бот знає про клініку. Він відповідає лише з цих даних і нічого не вигадує." / "Everything the bot knows about the clinic. It answers only from this data and makes nothing up."), `knowledge.saved` ("Збережено · {{ago}}" / "Saved · {{ago}}"), `knowledge.tabs.profile` ("Профіль клініки" / "Clinic profile"), `knowledge.tabs.hours` ("Години роботи" / "Opening hours"), `knowledge.tabsLabel` ("Розділи знань" / "Knowledge sections"), and `knowledge.save.*` (`save` "Зберегти"/"Save", `discard` "Скасувати зміни"/"Discard changes", `saved`, `failed`, `retry`, `conflictTitle`, `conflictText`, `loadLatest`, `leaveTitle`, `leaveText`, `stay`, `leave`), `knowledge.loadFailed`, `knowledge.tryAgain` (contracts/ui-routes.md); `translations.spec.ts` must keep uk/en key sets equal

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Time zone on the clinic, the permission filter, the knowledge route group, and the Knowledge page shell. No story can start before this phase is done.

- [X] T005 Add `src/FrontBuddy.Domain/Tenants/ClinicTimeZone.cs`: `sealed record` with `Value` (IANA id), `MaximumLength = 64`, `Create(string?)` trims and succeeds only when `TimeZoneInfo.TryFindSystemTimeZoneById(value, out _)` and length ≤ 64, else `TenantErrors.InvalidTimeZone` (new, code `Tenant.InvalidTimeZone`, Validation); add `ClinicTimeZone.Default` = `Europe/Kyiv` for seeding/migration only (research R2)
- [X] T006 Change `src/FrontBuddy.Domain/Tenants/Tenant.cs`: add `ClinicTimeZone TimeZone { get; private set; }`, change both `Create` overloads to take `ClinicTimeZone timeZone` after `name`, add `Result Rename(Name name, DateTime utcNow)` setting `UpdatedOnUtc`; update every caller: `src/FrontBuddy.Infrastructure/Persistence/Seeding/DevelopmentSeeder.cs` (pass `ClinicTimeZone.Default`), tests in `tests/FrontBuddy.Application.Tests/Domain/TenantTests.cs` and any other `Tenant.Create` call in `tests/`; add tests for `ClinicTimeZone` (valid `Europe/Kyiv`, invalid `Mars/Base`, empty, 65 chars) in `tests/FrontBuddy.Application.Tests/Domain/ClinicTimeZoneTests.cs` and for `Rename`
- [X] T007 Map `TimeZone` in `src/FrontBuddy.Infrastructure/Persistence/Configurations/TenantConfiguration.cs` (`nvarchar(64)`, required, conversion via `ClinicTimeZone.Create(value).Value`) and add migration `AddClinicTimeZone` with `dotnet ef migrations add AddClinicTimeZone --project src/FrontBuddy.Infrastructure --startup-project src/FrontBuddy.Api`; edit the generated `AddColumn` to use `defaultValue: "Europe/Kyiv"` so existing rows get Kyiv
- [X] T008 [P] Add `src/FrontBuddy.Domain/TenantMemberships/ClinicPermissions.cs`: `public enum ClinicPermission { ManageKnowledge }` and `public static bool IsAllowed(ClinicPermission permission, MembershipRole role)` (ManageKnowledge → `Owner` or `Administrator` only, matching `docs/product.md` "Edit knowledge"); add `MembershipErrors.PermissionDenied` (code `Membership.PermissionDenied`, `ErrorType.Forbidden`) in `src/FrontBuddy.Domain/TenantMemberships/MembershipErrors.cs`; tests for all four roles in `tests/FrontBuddy.Application.Tests/TenantMemberships/ClinicPermissionsTests.cs`
- [X] T009 Add `src/FrontBuddy.Api/Tenancy/ClinicPermissionFilter.cs` (an `IEndpointFilter` that reads `ITenantContext.Role` and returns `MembershipErrors.PermissionDenied.ToProblem()` when `ClinicPermissions.IsAllowed` is false) and `src/FrontBuddy.Api/Tenancy/RequireClinicPermissionExtensions.cs` with `RequireClinicPermission(this RouteGroupBuilder, ClinicPermission)` adding the filter (research R7)
- [X] T010 Add `src/FrontBuddy.Api/Endpoints/KnowledgeEndpoints.cs` with `MapKnowledgeEndpoints(this IEndpointRouteBuilder)` creating group `/api/v1/knowledge` with `.RequireClinic().RequireClinicPermission(ClinicPermission.ManageKnowledge)` (endpoints are added by the stories through private `Map…` methods called from here), and call `app.MapKnowledgeEndpoints()` in `src/FrontBuddy.Api/Program.cs`
- [X] T011 [P] Extend `src/FrontBuddy.UI/src/app/core/http/problem-details.ts`: add `PROBLEM_CODES.permissionDenied = 'Membership.PermissionDenied'`, `validationFailed = 'Validation.Failed'`, `versionConflict = 'Knowledge.VersionConflict'`, `duplicateDate = 'ScheduleException.DuplicateDate'`, `notFound = 'ScheduleException.NotFound'`, and `readFieldErrors(error: HttpErrorResponse): { field: string; code: string }[]` (returns `[]` for anything malformed, never logs the body); tests in `problem-details.spec.ts`; in `core/http/api-error.interceptor.spec.ts` add a test that a 403 with `Membership.PermissionDenied` calls `PageAccessService.deny()` and does NOT trigger the clinic-lost path
- [X] T012 [P] Add `src/FrontBuddy.UI/src/app/shared/pipes/time-ago.pipe.ts` (`timeAgo`, impure-free: takes an ISO string and a `now` signal value, returns `Intl.RelativeTimeFormat(lang, { numeric: 'auto' })` text: "just now" under 1 min, then minutes/hours/days) plus a root `@Service()` `NowService` in `src/FrontBuddy.UI/src/app/core/time/now.service.ts` exposing a `now` signal ticking every 30 s; spec covers uk and en outputs with a fixed clock (research R13)
- [X] T013 Turn the Knowledge feature into a layout route: rewrite `src/FrontBuddy.UI/src/app/features/knowledge/knowledge.routes.ts` to `{ path: '', component: KnowledgePageComponent, children: [{ path: '', pathMatch: 'full', redirectTo: 'profile' }, { path: 'profile', loadComponent: … ProfileTabComponent, title: 'knowledge.tabs.profile' }, { path: 'hours', loadComponent: … HoursTabComponent, title: 'knowledge.tabs.hours' }] }` and create placeholder `pages/profile-tab.component.ts` and `pages/hours-tab.component.ts`
- [X] T014 Rewrite `src/FrontBuddy.UI/src/app/features/knowledge/pages/knowledge-page.component.ts` to match the header and tab bar of `docs/design/source/KnowledgeProfile.dc.html`: `h1` `pages.knowledge.title` (24px/650, tracking −0.02em via tokens), subtitle `knowledge.subtitle`, right-aligned "Saved · {ago}" with a Lucide check icon in green shown only when `KnowledgeStateService.lastSavedUtc()` is set, PrimeNG `Tabs`/`TabList`/`Tab` with `routerLink` for **only** Profile and Hours (no counts, no other tabs, `aria-label` `knowledge.tabsLabel`), then `<router-outlet />`; no completeness card. Add `src/FrontBuddy.UI/src/app/features/knowledge/services/knowledge-state.service.ts` (feature-provided, not root) holding `lastSavedUtc` signal set by the active tab. Spec: renders two tabs, hides the indicator when null, axe clean
- [X] T015 [P] Add the shared save bar `src/FrontBuddy.UI/src/app/features/knowledge/components/save-bar.component.ts` styled like the footer bar in `docs/design/source/KnowledgePolicies.dc.html` (surface-2 background, top border, right-aligned ghost "Discard changes" + primary "Save", optional left slot for messages): inputs `saving`, `error: 'network' | null`; outputs `save`, `discard`; when `error === 'network'` shows a PrimeNG `Message` `knowledge.save.failed` and the Save button reads `knowledge.save.retry`; `role="region"` with an accessible name; spec + axe (clarification Q1, FR-015a)

**Checkpoint**: API builds with the empty knowledge group; `/knowledge` shows the header and two tabs with placeholders.

---

## Phase 3: User Story 1 - Owner fills in the clinic profile (Priority: P1) 🎯 MVP

**Goal**: Owner/Administrator views and saves the clinic profile with the three sections and the live patient preview.

**Independent Test**: As dev user in Ternopil (Owner), open `/knowledge/profile`, change every field, save, reload: values kept; Lviv's profile unchanged; invalid phone/link shows field errors.

### Domain and tests

- [X] T016 [P] [US1] Add value objects in `src/FrontBuddy.Domain/ClinicProfiles/`: `City` ("1–100 chars, trimmed"), `Address` ("1–300 chars, trimmed"), `UrgentMessage` ("1–1,000 chars, trimmed"), `PhoneNumber` ("E.164 after stripping `space - ( ) .`", regex `^\+[1-9]\d{7,14}$`, stored normalised), `EmergencyNumber` ("2–6 digits", `^\d{2,6}$`), `HttpsUrl` ("absolute `https://`, ≤ 2,000", `Uri.TryCreate(UriKind.Absolute)`, scheme https, non-empty host); errors in `ClinicProfileErrors.cs` with the field codes from data-model.md (`Field.Required`, `Field.TooLong`, `Phone.Invalid`, `EmergencyNumber.Invalid`, `Link.Invalid`, `Link.NotHttps`); empty/whitespace input → `Field.Required` (research R5)
- [X] T017 [P] [US1] Tests for every value object in T016 in `tests/FrontBuddy.Application.Tests/Domain/ClinicProfileValueObjectTests.cs`: trimming, limits at boundary (100/101, 300/301, 1000/1001, 2000/2001), `+380 (352) 52-14-70` → `+380352521470`, `0352521470` rejected, `103` and `112` accepted, `1` and `1234567` rejected, `http://x.ua` → `Link.NotHttps`, `not a url` → `Link.Invalid`
- [X] T018 [US1] Add `src/FrontBuddy.Domain/ClinicProfiles/ClinicProfile.cs` (`TenantId` as identity, `City`, `Address`, `HttpsUrl? MapLink`, `PhoneNumber ReceptionPhone`, `PhoneNumber? SecondPhone`, `EmergencyNumber`, `UrgentMessage`, `HttpsUrl? PrivacyNoticeLink`, `CreatedOnUtc`, `UpdatedOnUtc`), `ProfileDetails` record of those value objects, `static Create(Guid tenantId, ProfileDetails, DateTime utcNow)`, `Update(ProfileDetails, DateTime utcNow)`; `EmergencyDefaults.ForCountry("UA") = "103"` constant; `IClinicProfileRepository` (`GetAsync(Guid tenantId, CancellationToken)`, `Add(ClinicProfile)`, `SetExpectedVersion(ClinicProfile, byte[] version)`)
- [X] T019 [US1] Add `src/FrontBuddy.Application/Knowledge/GetProfile/{GetProfileQuery,GetProfileQueryHandler,ProfileResponse}.cs`: reads tenant (name) via `ITenantRepository` and profile via `IClinicProfileRepository` for `ITenantContext.TenantId`; never-saved → only `clinicName` and `emergencyNumber: "103"` set, `version`/`updatedOnUtc` null; `version` is base64 of the row version (contracts/knowledge-api.md)
- [X] T020 [US1] Add `src/FrontBuddy.Application/Knowledge/UpdateProfile/{UpdateProfileCommand,UpdateProfileCommandHandler}.cs`: build `Name` + all value objects, collect failures into one `ValidationError` with fields `clinicName, city, address, mapLink, receptionPhone, secondPhone, emergencyNumber, urgentMessage, privacyNoticeLink` (empty optional → null, not an error); version check: profile exists and `version` null or different → `KnowledgeErrors.VersionConflict` (code `Knowledge.VersionConflict`, Conflict); profile missing and `version` not null → conflict; set expected version on the repository; `Tenant.Rename` + create/update profile; save via `IUnitOfWork`; map `ConcurrencyConflictException` and `UniqueConstraintException` (PK race on create) → `Knowledge.VersionConflict`; return `ProfileResponse`. Logs carry tenant id only
- [X] T021 [US1] Handler tests in `tests/FrontBuddy.Application.Tests/Knowledge/ProfileHandlerTests.cs` with new in-memory fakes `tests/FrontBuddy.Application.Tests/TestSupport/InMemoryKnowledgeStore.cs` (implements `IClinicProfileRepository`, `ITenantRepository` reads, version bytes incremented on save) and `FakeTenantContext.cs`; register them in `TestApplication.CreateSender()`: empty profile defaults, valid create, update with current version, stale version → 409 code, several invalid fields → one `ValidationError` listing all, rename changes tenant name, only the context tenant is touched

### Persistence and API

- [X] T022 [US1] Add `src/FrontBuddy.Infrastructure/Persistence/Configurations/ClinicProfileConfiguration.cs` (table `ClinicProfiles`, key `TenantId`, FK to `Tenants` cascade, value-object conversions with the max lengths above, `RowVersion` shadow property `IsRowVersion()`), `DbSet` in `FrontBuddyDbContext`, `src/FrontBuddy.Infrastructure/Persistence/Repositories/ClinicProfileRepository.cs` (`SetExpectedVersion` sets `Entry(profile).Property("RowVersion").OriginalValue`; reads expose the version via a `GetVersion` helper used by handlers through the repository interface), register in `src/FrontBuddy.Infrastructure/DependencyInjection.cs`; add migration `AddClinicProfiles`
- [X] T023 [US1] Map `GET /profile` and `PUT /profile` in `src/FrontBuddy.Api/Endpoints/KnowledgeEndpoints.cs` (request DTO without any tenant field; `Results.Ok` or `ToProblem()`), and add both requests for Ternopil to `src/FrontBuddy.Api/FrontBuddy.Api.http`
- [X] T024 [US1] API tests in `tests/FrontBuddy.Api.Tests/Endpoints/KnowledgeProfileEndpointTests.cs` (register `InMemoryKnowledgeStore`-style fakes in `tests/FrontBuddy.Api.Tests/TestSupport/ApiFactory.cs`): Owner GET 200, PUT 200 with new version, 400 body contains `errors[]` for `receptionPhone` and `mapLink`, 409 on stale version, body containing `"tenantId"` of another clinic changes only the header clinic

### Web app

- [X] T025 [P] [US1] Add `src/FrontBuddy.UI/src/app/features/knowledge/models/profile.model.ts` (`ClinicProfile` DTO, `ProfileForm` string fields, `SaveResult<T> = { kind: 'ok'; value: T } | { kind: 'validation'; errors: FieldError[] } | { kind: 'conflict' } | { kind: 'failed' }`) and `services/profile-api.service.ts` (`get()`, `save(form, version)` mapping 400/409/network/5xx to `SaveResult`, 403 left to the global interceptor); spec with `HttpTestingController` for each outcome and that no clinic id is in the body
- [X] T026 [P] [US1] Add `src/FrontBuddy.UI/src/app/features/knowledge/validation/profile.ts`: pure feedback checks mirroring the API codes (required, lengths, `isPhone` E.164 after stripping, `isEmergencyNumber`, `isHttpsUrl`) and `formatPhone(e164)` (`+380XXXXXXXXX` → `+380 XX XXX XX XX`, others unchanged); spec with the same cases as T017
- [X] T027 [P] [US1] Add `src/FrontBuddy.UI/src/app/features/knowledge/components/profile-preview-card.component.ts` matching the "Як це бачить пацієнт" card of `KnowledgeProfile.dc.html`: eyebrow `knowledge.profile.preview.title`, patient bubble `preview.question`, bot bubble with "AI" mark and `preview.answer` built from inputs `city`, `address`, `mapLink` (link text `preview.openOnMap` only when valid), `phone` (formatted), note `preview.note`; bubble colours from tokens only; no AI call (FR-025); spec + axe
- [X] T028 [US1] Implement `src/FrontBuddy.UI/src/app/features/knowledge/pages/profile-tab.component.ts` (+ `.html`) with Signal Forms over `ProfileForm`: two-column layout per artboard; card **Basics** (`knowledge.profile.basics.title`/`subtitle`; clinic name full width, city, address, map link with PrimeNG `IconField` map-pin icon and an "Open map" (`knowledge.profile.openMap`) link opening in a new tab only when valid, reception phone, second phone with "· optional"); card **Emergency help** (urgent-tinted border/icon via tokens, subtitle, PrimeNG `Tag` "Ready" when saved with both fields else `knowledge.profile.requiredForGoLive`, emergency number 160px column with help naming the service, urgent text `Textarea` with Lucide lock icon in the label, help "Never generated by AI…", character count near the 1,000 limit); card **Privacy** (shield icon, link); aside with the preview card (live from form values); `SaveBarComponent` shown only while dirty; on `ok` refresh form + version, set `KnowledgeStateService.lastSavedUtc`, success `Toast`, and call `SessionService.reload()` if the clinic name changed; on `validation` mark each field with `errors.validation.<code>` and focus the first invalid input; loading → PrimeNG `Skeleton` blocks shaped like the three cards; load error → message + "Try again". Add all `knowledge.profile.*` and `errors.validation.*` keys (uk copy verbatim from the artboard, en to match) to both i18n files
- [X] T029 [US1] Spec `src/FrontBuddy.UI/src/app/features/knowledge/pages/profile-tab.component.spec.ts`: loads and shows values, empty profile shows `103` + "Required for go-live", editing shows the save bar and updates the preview, discard restores values, save success hides the bar and sets last saved, 400 marks fields and moves focus, axe clean in uk/en and in dark theme (`?theme=dark` class)

**Checkpoint**: Profile tab works end to end for Owner/Admin (MVP).

---

## Phase 4: User Story 2 - Owner sets the weekly opening hours (Priority: P1)

**Goal**: Weekly schedule with several intervals per day, closed days, copy Monday to weekdays, timeline, time zone subtitle.

**Independent Test**: On `/knowledge/hours`, close Sunday, give Wednesday two intervals, copy Mon to weekdays, save, reload: kept; overlapping intervals are refused with a marked day.

### Domain and tests

- [X] T030 [P] [US2] Add `src/FrontBuddy.Domain/OpeningHours/TimeInterval.cs` ("`StartMinute`, `EndMinute` (0–1440)… multiples of 5; `StartMinute` < `EndMinute`; `StartMinute` ≤ 1435; only `EndMinute` may be 1440"), `Create(int start, int end)` and `Parse(string start, string end)` for `"HH:mm"` (`"24:00"` only as end), `ToString` helpers; `DailyHours.cs` ("Closed ⇒ 0 intervals. Open ⇒ 1–4 intervals. Sorted by start; each next start > previous end (no overlap, no touching)") returning per-interval errors with index; `DaySchedule.cs`; errors in `OpeningHoursErrors.cs` with codes `Hours.InvalidTime`, `Hours.EndBeforeStart`, `Hours.Overlap`, `Hours.TooMany`, `Hours.OpenDayEmpty`, `Hours.DaysIncomplete` (research R4)
- [X] T031 [P] [US2] Tests in `tests/FrontBuddy.Application.Tests/Domain/OpeningHoursTests.cs`: `09:00–20:00` ok, `09:03` rejected, `20:00–09:00` rejected, `13:00–24:00` ok, `24:00` as start rejected, overlap `09–14`+`13–20` and touching `09–13`+`13–20` rejected with the second index, 5 intervals rejected, open with 0 rejected, closed with intervals rejected, unsorted input sorted
- [X] T032 [US2] Add `src/FrontBuddy.Domain/OpeningHours/WeeklySchedule.cs` (`TenantId` identity, "7 × `DaySchedule`… exactly one per `DayOfWeek`, stored Monday first", `CreatedOnUtc`, `UpdatedOnUtc`, `Create`, `Replace(days, utcNow)`) and `IWeeklyScheduleRepository` (`GetAsync`, `Add`, `SetExpectedVersion`)
- [X] T033 [US2] Add `src/FrontBuddy.Application/Knowledge/GetOpeningHours/{GetOpeningHoursQuery,GetOpeningHoursQueryHandler,OpeningHoursResponse}.cs` returning `timeZone` (from the tenant), `weekly` (null when never saved; days as `"monday"`…`"sunday"`, intervals as `"HH:mm"`, `version`, `updatedOnUtc`) and `exceptions: []` (filled in US3)
- [X] T034 [US2] Add `src/FrontBuddy.Application/Knowledge/UpdateWeeklySchedule/{UpdateWeeklyScheduleCommand,UpdateWeeklyScheduleCommandHandler}.cs`: validate all 7 days into one `ValidationError` (fields `days`, `days[i]`, `days[i].intervals[j]`, missing/duplicate day → `Hours.DaysIncomplete`), version rules exactly as T020 (code `Knowledge.VersionConflict`), save, return the `weekly` object
- [X] T035 [US2] Handler tests in `tests/FrontBuddy.Application.Tests/Knowledge/WeeklyScheduleHandlerTests.cs` (extend `InMemoryKnowledgeStore` with `IWeeklyScheduleRepository`): not set → `weekly: null` + time zone, create, update, stale version, overlap error path `days[0].intervals[1]`, six days → `Hours.DaysIncomplete`

### Persistence and API

- [X] T036 [US2] Add `src/FrontBuddy.Infrastructure/Persistence/Configurations/WeeklyScheduleConfiguration.cs` (table `ClinicWeeklySchedules`, key `TenantId`, FK cascade, `Days` as a JSON column via EF Core 10 complex collection `.ToJson()`; if that fails for these records, use a `System.Text.Json` value converter + `ValueComparer` on `nvarchar(max)` per research R3 fallback; `RowVersion`), `DbSet`, `Repositories/WeeklyScheduleRepository.cs`, DI registration; add migration `AddClinicWeeklySchedules`
- [X] T037 [US2] Map `GET /hours` and `PUT /hours/weekly` in `src/FrontBuddy.Api/Endpoints/KnowledgeEndpoints.cs`; add requests to `src/FrontBuddy.Api/FrontBuddy.Api.http`; API tests in `tests/FrontBuddy.Api.Tests/Endpoints/KnowledgeHoursEndpointTests.cs` (200 with `timeZone`, 400 overlap with `errors[]`, 409 stale)

### Web app

- [X] T038 [P] [US2] Add `src/FrontBuddy.UI/src/app/features/knowledge/models/opening-hours.model.ts` (DTOs from contracts/knowledge-api.md, `Weekday` union, `IntervalForm`, `DayForm`) and `services/opening-hours-api.service.ts` (`get()`, `saveWeekly(days, version)` → `SaveResult`); spec per outcome
- [X] T039 [P] [US2] Add `src/FrontBuddy.UI/src/app/features/knowledge/validation/hours.ts`: pure `parseTime("HH:mm") → minutes | null` (accepts `24:00`), `checkDay(day) → { index, code }[]` with the same codes as T030, `copyMondayToWeekdays(days)`, `typicalWeek()` (Mon–Fri 09:00–18:00, Sat–Sun closed), `addBreak(interval)` (splits one interval into two with a one-hour gap in the middle, e.g. 09:00–20:00 → 09:00–14:00 + 15:00–20:00, rounded to 5 min), `timelineSegments(intervals)` (percent left/right on a 06:00–24:00 axis, clipped); `timeZoneLabel(zone, lang, now)` → `{ label, offset }` using the `timeZones.<id>` key fallback to the id and `Intl.DateTimeFormat(lang, { timeZone, timeZoneName: 'shortOffset' })` rendered as `UTC±h`; spec for each
- [X] T040 [P] [US2] Add `src/FrontBuddy.UI/src/app/features/knowledge/components/day-timeline.component.ts` (the `.bar` from `KnowledgeHours.dc.html`: track `surface-2`, segments `primary` at 85% opacity, `aria-hidden="true"` because the times are already in the row) and `components/day-row.component.ts` (grid `120px 44px 1fr minmax(160px,1.1fr)`: day name from `Intl` weekday in the active language, PrimeNG `ToggleSwitch` with `aria-label` "<day>: open/closed", intervals as PrimeNG `InputMask` `99:99` (72px, tabular numbers) separated by "–", remove-interval button for extra intervals, `ibtn` "Add break" (`knowledge.hours.addBreak`) when fewer than 4 intervals, "Closed" muted text when off, invalid intervals marked with `errors.validation.<code>` and `aria-invalid`); specs + axe
- [X] T041 [US2] Add `src/FrontBuddy.UI/src/app/features/knowledge/components/weekly-schedule-card.component.ts` (header "Тижневий розклад"/"Weekly schedule", subtitle `knowledge.hours.weeklySubtitle` with `{zone}` and `{offset}`, secondary small button with Lucide copy icon `knowledge.hours.copyMonToWeekdays`, header row `День / Години / 06 12 18 24`, seven `DayRow`s Monday first, empty state when `weekly` is null: `knowledge.hours.notSetTitle`/`notSetText` + "Use a typical week" button that fills `typicalWeek()` as unsaved edits), plus `SaveBarComponent` at the bottom of the card while dirty
- [X] T042 [US2] Implement `src/FrontBuddy.UI/src/app/features/knowledge/pages/hours-tab.component.ts` layout per `KnowledgeHours.dc.html` (weekly card `flex 1 1 560px`, right column reserved for the exceptions card added in US3), loading skeletons, load error + retry, save flow like T028 (toast, last saved, field errors mapped from `days[i].intervals[j]`, focus first invalid); add every `knowledge.hours.*` key used so far and `timeZones.Europe/Kyiv` ("Час Києва"/"Kyiv time") to both i18n files
- [X] T043 [US2] Spec `src/FrontBuddy.UI/src/app/features/knowledge/pages/hours-tab.component.spec.ts`: seven rows, Wednesday two segments, toggle off shows Closed, add break, copy Mon to weekdays leaves Sat/Sun, overlap marks the row and blocks save, empty state + typical week, subtitle shows label and offset, axe clean uk/en and dark

**Checkpoint**: Profile and weekly hours both work.

---

## Phase 5: User Story 4 - Only owners and administrators (Priority: P1)

**Goal**: Receptionist/Viewer get 403 from every knowledge endpoint and "No access" in the app; every call is scoped to the header clinic.

**Independent Test**: As dev user in Lviv (Receptionist), `/knowledge/hours` shows "No access"; direct API calls return 403 `Membership.PermissionDenied`.

- [X] T044 [P] [US4] Add `tests/FrontBuddy.Api.Tests/Endpoints/KnowledgeAccessTests.cs`: a `[Theory]` over every knowledge endpoint and method mapped so far (and the exception endpoints once US3 exists) × roles `Receptionist`, `Viewer` → 403 with `code: "Membership.PermissionDenied"` and no change in the fake store; `Owner`, `Administrator` → not 403; missing header → 400 `Tenant.ClinicHeaderInvalid`; inaccessible clinic → 403 uniform `Tenant.ClinicNotAccessible` body; enumerate endpoints from the route group's data source so a new endpoint without the filter fails the test
- [X] T045 [P] [US4] Add a route test in `src/FrontBuddy.UI/src/app/features/knowledge/knowledge-access.spec.ts` (or extend `core/auth/guards/guards.spec.ts`): with `fake-session` role `receptionist` and `viewer`, navigating to `/knowledge/profile` and `/knowledge/hours` renders the No-access state, the URL stays, and no `/api/v1/knowledge` request is made; with `owner` the tab loads
- [X] T046 [US4] Verify `src/FrontBuddy.UI/src/app/core/layout/sidebar/sidebar.component.ts` hides or gates the Knowledge item for Receptionist/Viewer consistently with the other Setup items (FR-024, US4 scenario 4); add/adjust the sidebar spec case

**Checkpoint**: Role and tenant isolation proven by tests for all current endpoints.

---

## Phase 6: User Story 3 - Holidays and exceptions (Priority: P2)

**Goal**: Add, edit, delete date exceptions (closed or different hours) with a month calendar and upcoming list.

**Independent Test**: Add a closed and a short-hours exception, see calendar marks and list, edit one, delete one; a second exception on the same date is refused.

### Domain and tests

- [X] T047 [P] [US3] Add `src/FrontBuddy.Domain/OpeningHours/ExceptionName.cs` ("1–100 chars, trimmed") and `ScheduleException.cs` (`Id`, `TenantId`, `DateOnly Date`, `ExceptionName Name`, `DailyHours Hours`, timestamps; `Create(tenantId, date, name, hours, DateOnly today, utcNow)` rejects `date < today` with `Exception.DateInPast`; `Update(date, name, hours, today, utcNow)` allows keeping a past date but rejects moving to another past date); `IScheduleExceptionRepository` (`ListFromAsync(tenantId, DateOnly from)`, `GetAsync(tenantId, id)`, `ExistsOnDateAsync(tenantId, date, excludeId)`, `Add`, `Remove`, `SetExpectedVersion`); errors `ScheduleException.DuplicateDate` (Conflict), `ScheduleException.NotFound` (NotFound); tests in `tests/FrontBuddy.Application.Tests/Domain/ScheduleExceptionTests.cs`
- [X] T048 [US3] Add handlers in `src/FrontBuddy.Application/Knowledge/`: `CreateScheduleException/`, `UpdateScheduleException/`, `DeleteScheduleException/` (commands + handlers). "Today" = `TimeProvider` now converted to the tenant's `ClinicTimeZone`; validation into one `ValidationError` (fields `date`, `name`, `intervals[j]`); duplicate date pre-check and `UniqueConstraintException` → `ScheduleException.DuplicateDate`; unknown id or other tenant's id → `ScheduleException.NotFound`; stale version / `ConcurrencyConflictException` → `Knowledge.VersionConflict`. Extend `GetOpeningHoursQueryHandler` to return exceptions dated from 12 months before today, ordered by date (research R10)
- [X] T049 [US3] Handler tests in `tests/FrontBuddy.Application.Tests/Knowledge/ScheduleExceptionHandlerTests.cs` (extend the in-memory store; `FakeTimeProvider` set to 23:30 UTC to prove "today" uses Kyiv): create closed, create with intervals, yesterday → `Exception.DateInPast`, duplicate → 409 code, update, delete, stale version, other tenant's id → not found, GET window and order

### Persistence and API

- [X] T050 [US3] Add `src/FrontBuddy.Infrastructure/Persistence/Configurations/ScheduleExceptionConfiguration.cs` (table `ClinicScheduleExceptions`, `Date` as `date`, `Name` `nvarchar(100)`, `Hours` JSON column as in T036, `RowVersion`, FK cascade, unique index `IX_ClinicScheduleExceptions_TenantId_Date`), `DbSet`, `Repositories/ScheduleExceptionRepository.cs`, DI; add migration `AddClinicScheduleExceptions`
- [X] T051 [US3] Map `POST /hours/exceptions` (201 + `Location`), `PUT /hours/exceptions/{id:guid}`, `DELETE /hours/exceptions/{id:guid}?version=` (204) in `src/FrontBuddy.Api/Endpoints/KnowledgeEndpoints.cs`; add requests to `FrontBuddy.Api.http`; API tests in `tests/FrontBuddy.Api.Tests/Endpoints/KnowledgeExceptionsEndpointTests.cs` (201, 400 past date, 409 duplicate with its code, 404 other clinic, 204, 409 stale) and confirm T044's theory now includes them

### Web app

- [X] T052 [P] [US3] Extend `src/FrontBuddy.UI/src/app/features/knowledge/services/opening-hours-api.service.ts` with `createException`, `updateException`, `deleteException(id, version)` mapping 409 `ScheduleException.DuplicateDate` → `{ kind: 'duplicate-date' }`, 404 → `{ kind: 'not-found' }`; spec
- [X] T053 [P] [US3] Add `src/FrontBuddy.UI/src/app/features/knowledge/components/exception-dialog.component.ts`: PrimeNG `Dialog` (modal, focus trap, title add/edit) with `DatePicker` for the date (min = today in the clinic time zone for new ones), name `InputText`, "Closed" / "Different hours" choice (PrimeNG `SelectButton`), interval rows reusing the `InputMask` pattern and `checkDay` from `validation/hours.ts`, Save/Cancel, Delete (edit only, via `ConfirmDialog`); shows `errors.validation.<code>` per field and the duplicate-date message on the date field; spec + axe
- [X] T054 [US3] Add `src/FrontBuddy.UI/src/app/features/knowledge/components/exceptions-card.component.ts` matching the right card of `KnowledgeHours.dc.html`: header "Винятки й свята"/"Exceptions and holidays", subtitle "take priority over the weekly schedule", primary small "+ Exception"; month title from `Intl` with prev/next `ibtn`s (`aria-label`s); inline PrimeNG `DatePicker` (Monday first, `showOtherMonths=false`) with a date template marking closed dates (`red-bg`/`red-fg` + dot `red`) and different-hours dates (`amber-bg`/`amber-fg` + dot `amber`), Sundays muted, marks also exposed to screen readers via an `aria-label` per marked date; legend (Closed / Different hours); list of exceptions from today in the clinic time zone (date `d MMM` tabular, name, "Closed" in `red-fg` or hours in `amber-fg`, edit `ibtn`); empty line `knowledge.hours.emptyExceptions` with the add action; "today" and months computed in the clinic time zone
- [X] T055 [US3] Place `ExceptionsCardComponent` in `src/FrontBuddy.UI/src/app/features/knowledge/pages/hours-tab.component.ts` (`flex 1 1 340px; max-width 420px`), wire create/edit/delete to the service, refresh the list and `lastSavedUtc` after each success, toast on success; add remaining `knowledge.hours.*` keys to both i18n files; extend `hours-tab.component.spec.ts`: calendar marks, list order, add/edit/delete flows, duplicate-date message, empty state, axe

**Checkpoint**: Full Hours tab.

---

## Phase 7: User Story 5 - Edits are not lost and not silently overwritten (Priority: P2)

**Goal**: Leave-page confirmation, save errors with retry, conflict handling with "Load latest", loading/error states.

**Independent Test**: Edit then switch tab (dialog); stop the API and save (error + retry, edits kept); save in two browsers (conflict + Load latest).

- [X] T056 [P] [US5] Add `src/FrontBuddy.UI/src/app/features/knowledge/guards/unsaved-changes.guard.ts`: `export interface HasUnsavedChanges { hasUnsavedChanges(): boolean }` and a functional `CanDeactivateFn<HasUnsavedChanges>` that, when dirty, opens PrimeNG `ConfirmationService` with `knowledge.save.leaveTitle`/`leaveText`, accept `leave`, reject `stay`, resolving to the choice; register `canDeactivate` on both child routes in `knowledge.routes.ts` and provide `ConfirmationService` + a `<p-confirmdialog>` in `KnowledgePageComponent`; spec for clean (no dialog), dirty + stay, dirty + leave, and that the sidebar "Switch clinic" link (`/clinics`) is also blocked
- [X] T057 [US5] Implement `HasUnsavedChanges` in `profile-tab.component.ts` and `hours-tab.component.ts` (weekly form dirty or exception dialog open with changes) and add a `host: { '(window:beforeunload)': 'onBeforeUnload($event)' }` handler that calls `event.preventDefault()` only when dirty
- [X] T058 [US5] Conflict and failure UI in both tabs: on `conflict` show a PrimeNG `Message` (severity warn) in the affected card with `knowledge.save.conflictTitle`/`conflictText` and a "Load latest" button that reloads from the API and discards edits; on `failed` keep edits and pass `error='network'` to `SaveBarComponent` (Retry re-sends the same request); in the exception dialog show the conflict inline with "Load latest" (closes dialog and reloads hours); inputs read-only while saving
- [X] T059 [US5] Specs: extend `profile-tab.component.spec.ts` and `hours-tab.component.spec.ts` with 409 → conflict message → Load latest resets values and version; network error → edits kept + Retry succeeds; saving state disables Save; beforeunload prevented only when dirty; axe clean for the conflict and error states
- [X] T060 [P] [US5] Backend conflict test across two "editors" in `tests/FrontBuddy.Api.Tests/Endpoints/KnowledgeConcurrencyTests.cs`: GET twice, PUT with the first version succeeds, PUT with the same old version → 409 `Knowledge.VersionConflict` and the stored value is the first editor's, for profile, weekly schedule and an exception (SC-004)

**Checkpoint**: No silent overwrites, no lost edits.

---

## Phase 8: User Story 6 - Developers get realistic data (Priority: P3)

**Goal**: Dev clinics seeded with profile, time zone, weekly schedule and exceptions, idempotently.

**Independent Test**: Fresh local DB → both clinics have data; restart → no duplicates, edits kept; non-Development → nothing seeded.

- [X] T061 [US6] Extend `src/FrontBuddy.Infrastructure/Persistence/Seeding/DevSeedData.cs` with Ternopil profile (city "Тернопіль", address "вул. Руська, 18, 2 поверх", map `https://maps.app.goo.gl/Posmishka-Ternopil`, phones `+380352521470` and `+380673521470`, emergency `103`, urgent text from `KnowledgeProfile.dc.html`, privacy `https://posmishka.ua/privacy`), Lviv profile (Lviv sample values, no second phone), Ternopil weekly schedule (Mon, Tue, Thu, Fri 09:00–20:00; Wed 09:00–13:00 + 14:00–20:00; Sat 09:00–15:00; Sun closed), Lviv Mon–Fri 09:00–18:00 / Sat–Sun closed, and four Ternopil exceptions in the next 12 months computed from `utcNow` (sanitary day closed, doctors' training 09:00–14:00, 25 Dec closed, 31 Dec 09:00–14:00)
- [X] T062 [US6] Extend `src/FrontBuddy.Infrastructure/Persistence/Seeding/DevelopmentSeeder.cs` to insert each profile, schedule and exception only when missing (never update existing rows); keep it Development-only via the existing `Database:InitializeOnStartup` + environment check in `Program.cs`
- [X] T063 [US6] Update `src/FrontBuddy.Api/FrontBuddy.Api.http` comments with the seeded clinic ids/roles for the knowledge requests, and run quickstart step 2 (fresh DB, restart) against local SQL Server; record any failure in the task notes

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T064 [P] Check that no log statement in the new handlers, repositories or endpoints includes profile values (phones, texts, links): ids only (FR-029); and that nothing in `features/knowledge` writes to `localStorage`/`sessionStorage` or `console`
- [ ] T065 [P] Design review against `docs/design/source/KnowledgeProfile.dc.html` and `KnowledgeHours.dc.html` in light and `?theme=dark`, uk and en: spacing, type sizes, colours from tokens, only two tabs, no counts, no completeness card (SC-007); fix differences
- [X] T066 [P] Confirm `?preview=design` still renders the shell on `/knowledge/*` (plan watch point 5)
- [X] T067 Run `dotnet build FrontBuddy.sln`, `dotnet test --solution FrontBuddy.sln`, `dotnet format FrontBuddy.sln --verify-no-changes`, and in `src/FrontBuddy.UI` `npm run build`, `npm test -- --watch=false`, `npx prettier --check src`; fix everything until clean (zero warnings)
- [ ] T068 Run the full `specs/003-clinic-profile-hours/quickstart.md` (API table, web steps 1–12) and report any step not run or failing

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (1)** → **Foundational (2)** → user stories.
- **US1 (3)** and **US2 (4)** depend only on Foundational; they can run in parallel (different files), except both edit `KnowledgeEndpoints.cs`, `FrontBuddyDbContext.cs`, `DependencyInjection.cs`, `ApiFactory.cs`, the i18n files and `InMemoryKnowledgeStore.cs` (sequence those edits).
- **US4 (5)** needs at least one story's endpoints and tabs (US1 or US2); its endpoint theory grows automatically as US3 adds endpoints.
- **US3 (6)** depends on US2 (`DailyHours`, `GetOpeningHours`, Hours tab, `validation/hours.ts`).
- **US5 (7)** depends on US1 and US2 tabs (and US3 for the dialog conflict part).
- **US6 (8)** depends on the entities of US1–US3 it seeds.
- **Polish (9)** last.

### Within each story

Domain value objects + their tests → aggregate → handlers + tests → EF configuration + migration → endpoints + API tests → UI models/services → components → page → page spec.

## Parallel Examples

- **Setup**: T002, T003, T004 together after T001.
- **Foundational**: T008, T011, T012, T015 in parallel with T005–T007 and T009–T010.
- **US1**: T016 + T017 (domain) in parallel with T025, T026, T027 (UI pieces that only need the contract).
- **US2**: T030 + T031 in parallel with T038, T039, T040.
- **US4**: T044 (API) and T045 (UI) in parallel.
- **US3**: T047 in parallel with T052 and T053.
- **US5**: T056 and T060 in parallel.

## Implementation Strategy

### MVP first

1. Phases 1–2.
2. Phase 3 (US1, Profile). Then run T044's role tests for the profile endpoints only. **Stop and validate**: profile saved per clinic, field errors, role 403 — this is the MVP (go-live needs the profile and emergency text).

### Incremental delivery

1. + US2 (weekly hours) → both go-live-required knowledge parts exist.
2. + US4 complete (all endpoints covered, UI checks).
3. + US3 (exceptions).
4. + US5 (unsaved/conflict UX polish on top of the backend conflict detection already built in US1–US3).
5. + US6 (seed), then Polish.

Each increment ends with `dotnet build/test/format` and the UI build/test/prettier passing.
