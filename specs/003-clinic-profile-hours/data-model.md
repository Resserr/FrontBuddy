# Data Model: Clinic Profile and Opening Hours

Decisions behind this model: [research.md](research.md). None of these entities hold patient data, so retention and `/delete` do not apply (Principle III).

## Changed: `Tenant` (Domain/Tenants)

| Field | Type | Rules |
|---|---|---|
| `Name` | `Name` (existing) | 1–100 chars, trimmed. Also the profile's "clinic name" |
| `TimeZone` | `ClinicTimeZone` (new VO) | IANA id, must resolve via `TimeZoneInfo.TryFindSystemTimeZoneById`. Max 64 chars |

- `Tenant.Create(id, name, timeZone, createdOnUtc)`: time zone required.
- `Tenant.Rename(Name, utcNow)`: new behaviour, sets `UpdatedOnUtc`.
- Migration: `Tenants.TimeZone nvarchar(64) NOT NULL`, existing rows `Europe/Kyiv`.

## New: `ClinicProfile` (Domain/ClinicProfiles)

One per clinic. Table `ClinicProfiles`, key `TenantId` (FK → `Tenants.Id`, cascade delete).

| Field | Type | Required | Rules |
|---|---|---|---|
| `TenantId` | Guid | yes | Key; set from `ITenantContext` only |
| `City` | `City` | yes | 1–100 chars, trimmed |
| `Address` | `Address` | yes | 1–300 chars, trimmed |
| `MapLink` | `HttpsUrl?` | no | absolute `https://`, ≤ 2,000 |
| `ReceptionPhone` | `PhoneNumber` | yes | E.164 after stripping `space - ( ) .` |
| `SecondPhone` | `PhoneNumber?` | no | same |
| `EmergencyNumber` | `EmergencyNumber` | yes | 2–6 digits |
| `UrgentMessage` | `UrgentMessage` | yes | 1–1,000 chars, trimmed |
| `PrivacyNoticeLink` | `HttpsUrl?` | no | absolute `https://`, ≤ 2,000 |
| `RowVersion` | rowversion | — | concurrency token |
| `CreatedOnUtc`, `UpdatedOnUtc` | DateTime | — | |

- `ClinicProfile.Create(tenantId, details, utcNow)` and `Update(details, utcNow)`; `details` is a record of the value objects above.
- Not stored = "not filled in": `GET` returns empty fields, the tenant name, `emergencyNumber: "103"` (default for Ukraine, a constant per country in `EmergencyDefaults`, not a tenant constant) and `version: null`.
- Derived (not stored): `emergencyReady` = profile exists with emergency number and urgent message (always true once saved, because both are required). The app shows "Required for go-live" until then.

## New: `WeeklySchedule` (Domain/OpeningHours)

One per clinic. Table `ClinicWeeklySchedules`, key `TenantId` (FK, cascade).

| Field | Type | Rules |
|---|---|---|
| `TenantId` | Guid | key |
| `Days` | 7 × `DaySchedule` (JSON column `Days`) | exactly one per `DayOfWeek`, stored Monday first |
| `RowVersion` | rowversion | |
| `CreatedOnUtc`, `UpdatedOnUtc` | DateTime | |

`DaySchedule`: `DayOfWeek Day`, `DailyHours Hours`.

`DailyHours` (VO, shared with exceptions): `IsClosed` + `IReadOnlyList<TimeInterval> Intervals`.
- Closed ⇒ 0 intervals. Open ⇒ 1–4 intervals.
- Sorted by start; each next start > previous end (no overlap, no touching).

`TimeInterval` (VO): `StartMinute`, `EndMinute` (0–1440).
- Both multiples of 5; `StartMinute` < `EndMinute`; `StartMinute` ≤ 1435; only `EndMinute` may be 1440 (`24:00`). No crossing midnight.
- Wire format `"HH:mm"`.

Not stored = "not set": `GET` returns `weekly: null`; the app offers the typical-week template (Mon–Fri 09:00–18:00, Sat–Sun closed), saved only on Save.

## New: `ScheduleException` (Domain/OpeningHours)

Table `ClinicScheduleExceptions`.

| Field | Type | Rules |
|---|---|---|
| `Id` | Guid | key |
| `TenantId` | Guid | FK, cascade; indexed with `Date` |
| `Date` | `DateOnly` (`date`) | unique per clinic; new ones ≥ today in the clinic time zone |
| `Name` | `ExceptionName` | 1–100 chars, trimmed |
| `Hours` | `DailyHours` (JSON column `Hours`) | closed or 1–4 intervals, same rules |
| `RowVersion` | rowversion | |
| `CreatedOnUtc`, `UpdatedOnUtc` | DateTime | |

- Unique index `IX_ClinicScheduleExceptions_TenantId_Date`.
- `Create(tenantId, date, name, hours, today, utcNow)` rejects `date < today`; `Update(date, name, hours, utcNow)` may keep a past date but moving to another past date is rejected.
- Effective hours for a date (for later features): exception if one exists, else the weekly day.

## Errors (stable codes the app translates)

| Code | Type → status | When |
|---|---|---|
| `Validation.Failed` | Validation → 400 | Any field rules; carries `errors[]` |
| field codes inside `errors[]` | — | `Field.Required`, `Field.TooLong`, `Phone.Invalid`, `EmergencyNumber.Invalid`, `Link.Invalid`, `Link.NotHttps`, `Hours.InvalidTime`, `Hours.EndBeforeStart`, `Hours.Overlap`, `Hours.TooMany`, `Hours.OpenDayEmpty`, `Hours.DaysIncomplete`, `Exception.DateInPast` |
| `Membership.PermissionDenied` | Forbidden → 403 | Role is not Owner/Administrator |
| `Tenant.ClinicNotAccessible` | 403 (existing, uniform body) | Header clinic not accessible |
| `Knowledge.VersionConflict` | Conflict → 409 | Stale `version`, or created meanwhile |
| `ScheduleException.DuplicateDate` | Conflict → 409 | Another exception on that date |
| `ScheduleException.NotFound` | NotFound → 404 | Unknown id in this clinic (also for another clinic's id) |

## Client models (web app, `features/knowledge/models`)

- `ClinicProfile` = API profile DTO; `ProfileForm` = same fields as strings for Signal Forms.
- `OpeningHours` = `{ timeZone, weekly: WeeklySchedule | null, exceptions: ScheduleException[] }`.
- Form state per tab: `loading | load-error | ready`, `dirty`, `saving`, `saveError: 'network' | 'conflict' | 'validation' | null`, `lastSavedUtc`.
- Nothing from this feature is stored in browser storage (FR-029).

## State: profile / weekly save

```
clean ──edit──▶ dirty ──Save──▶ saving ──200──▶ clean (version, updatedOnUtc refreshed)
  ▲               │  ▲             ├──400──▶ dirty + field errors
  └──Discard──────┘  │             ├──409──▶ dirty + conflict (Load latest → clean, edits lost)
                     └─────────────┴──network/5xx──▶ dirty + save error (Retry)
                                   └──403──▶ No access state
```
