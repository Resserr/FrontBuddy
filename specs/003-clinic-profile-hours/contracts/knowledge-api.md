# Contract: Knowledge API (profile and opening hours)

All endpoints:
- require `Authorization: Bearer` and `X-Clinic-Id` (rules in `specs/001-identity-tenant-foundation/contracts/http-headers.md`);
- are in one route group with `RequireClinic()` and `RequireClinicPermission(ManageKnowledge)`: Owner and Administrator only;
- never read a clinic id from the body or query string; any such property is ignored;
- return ProblemDetails with `code` on failure (see [data-model.md](../data-model.md#errors-stable-codes-the-app-translates)).

Common failures on every endpoint:

| Status | `code` | When |
|---|---|---|
| 401 | — | No or invalid token |
| 400 | `Tenant.ClinicHeaderInvalid` | Header missing or not a Guid |
| 403 | `Tenant.ClinicNotAccessible` | Clinic not accessible (uniform body) |
| 403 | `Membership.PermissionDenied` | Role is Receptionist or Viewer |

`version` is an opaque string (base64 rowversion). Times are `"HH:mm"`, `"24:00"` allowed only as an end. Dates are `"yyyy-MM-dd"` in the clinic's time zone. Days are `"monday"` … `"sunday"`.

Validation failure body (400):

```json
{
  "status": 400,
  "title": "One or more fields are invalid.",
  "code": "Validation.Failed",
  "errors": [
    { "field": "receptionPhone", "code": "Phone.Invalid" },
    { "field": "days[2].intervals[1]", "code": "Hours.Overlap" }
  ]
}
```

---

## `GET /api/v1/knowledge/profile`

200:

```json
{
  "clinicName": "Dev Clinic Ternopil",
  "city": "Тернопіль",
  "address": "вул. Руська, 18, 2 поверх",
  "mapLink": "https://maps.app.goo.gl/example",
  "receptionPhone": "+380352521470",
  "secondPhone": "+380673521470",
  "emergencyNumber": "103",
  "urgentMessage": "…",
  "privacyNoticeLink": "https://example.ua/privacy",
  "version": "AAAAAAAAB9E=",
  "updatedOnUtc": "2026-12-26T10:15:00Z"
}
```

Never saved: all fields except `clinicName` and `emergencyNumber` (`"103"`) are `null`, `version` and `updatedOnUtc` are `null`.

## `PUT /api/v1/knowledge/profile`

Request: the fields above (except `updatedOnUtc`), plus `version` (`null` when never saved). Empty strings count as missing. Optional: `mapLink`, `secondPhone`, `privacyNoticeLink`.

| Status | Body / code |
|---|---|
| 200 | The saved profile (as `GET`), new `version` and `updatedOnUtc` |
| 400 | `Validation.Failed` with `errors[]` (fields: `clinicName`, `city`, `address`, `mapLink`, `receptionPhone`, `secondPhone`, `emergencyNumber`, `urgentMessage`, `privacyNoticeLink`) |
| 409 | `Knowledge.VersionConflict` |

Renaming the clinic (`clinicName`) changes the name returned by `GET /api/v1/me`.

---

## `GET /api/v1/knowledge/hours`

200:

```json
{
  "timeZone": "Europe/Kyiv",
  "weekly": {
    "days": [
      { "day": "monday", "closed": false, "intervals": [ { "start": "09:00", "end": "20:00" } ] },
      { "day": "wednesday", "closed": false, "intervals": [ { "start": "09:00", "end": "13:00" }, { "start": "14:00", "end": "20:00" } ] },
      { "day": "sunday", "closed": true, "intervals": [] }
    ],
    "version": "AAAAAAAAB9I=",
    "updatedOnUtc": "2026-12-26T10:20:00Z"
  },
  "exceptions": [
    { "id": "…", "date": "2027-01-07", "name": "Різдво", "closed": true, "intervals": [], "version": "AAAAAAAAB9M=" },
    { "id": "…", "date": "2027-12-31", "name": "Скорочений день", "closed": false, "intervals": [ { "start": "09:00", "end": "14:00" } ], "version": "AAAAAAAAB9Q=" }
  ]
}
```

(Example shortened; `days` always has seven entries, Monday first.) `weekly` is `null` when never saved. `exceptions` holds every exception dated from 12 months before today onward, ordered by date.

## `PUT /api/v1/knowledge/hours/weekly`

Request: `{ "days": [ 7 × { day, closed, intervals } ], "version": "…" | null }`.

| Status | Body / code |
|---|---|
| 200 | The saved `weekly` object |
| 400 | `Validation.Failed` (fields `days`, `days[i]`, `days[i].intervals[j]`) |
| 409 | `Knowledge.VersionConflict` |

## `POST /api/v1/knowledge/hours/exceptions`

Request: `{ "date": "2027-01-07", "name": "Різдво", "closed": true, "intervals": [] }`.

| Status | Body / code |
|---|---|
| 201 | The exception (with `id`, `version`); `Location` header |
| 400 | `Validation.Failed` (fields `date`, `name`, `intervals[j]`; `Exception.DateInPast`) |
| 409 | `ScheduleException.DuplicateDate` |

## `PUT /api/v1/knowledge/hours/exceptions/{id}`

Request: as `POST` plus `version`.

| Status | Body / code |
|---|---|
| 200 | The exception |
| 400 | `Validation.Failed` |
| 404 | `ScheduleException.NotFound` (also for an id belonging to another clinic) |
| 409 | `Knowledge.VersionConflict` or `ScheduleException.DuplicateDate` |

## `DELETE /api/v1/knowledge/hours/exceptions/{id}?version=…`

| Status | Body / code |
|---|---|
| 204 | Deleted |
| 404 | `ScheduleException.NotFound` |
| 409 | `Knowledge.VersionConflict` |

The query carries only the version, never tenant data.
