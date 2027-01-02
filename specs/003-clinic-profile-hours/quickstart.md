# Quickstart: validate Clinic Profile and Opening Hours

Proves the feature end to end. Contracts: [knowledge-api.md](contracts/knowledge-api.md), [ui-routes.md](contracts/ui-routes.md). Model: [data-model.md](data-model.md).

## Prerequisites

- Local SQL Server running and `Database:ConnectionString` set (root `CLAUDE.md`).
- A dev token: `dotnet user-jwts create --project src/FrontBuddy.Api --name dev-admin --claim email=admin@frontbuddy.dev --claim "name=Dev Admin" --output token`.
- Seeded clinics: Ternopil `c0000000-0000-0000-0000-000000000001` (dev user is **Owner**), Lviv `c0000000-0000-0000-0000-000000000002` (dev user is **Receptionist**).

## 1. Automated gates

```bash
dotnet build FrontBuddy.sln
dotnet test --solution FrontBuddy.sln
dotnet format FrontBuddy.sln --verify-no-changes
cd src/FrontBuddy.UI && npm run build && npm test -- --watch=false && npx prettier --check src
```

All pass with zero warnings.

## 2. Migration and seed

```bash
dotnet run --project src/FrontBuddy.Api
```

Expected: the new migration applies; `Tenants.TimeZone` is `Europe/Kyiv` for both clinics; `ClinicProfiles`, `ClinicWeeklySchedules` have a row per dev clinic; `ClinicScheduleExceptions` has the Ternopil exceptions. Restart: row counts unchanged (no duplicates), and an edit made in step 4 survives.

## 3. API checks (`src/FrontBuddy.Api/FrontBuddy.Api.http`)

| Request | Expected |
|---|---|
| `GET /api/v1/knowledge/profile`, `X-Clinic-Id: <Ternopil>` | 200, seeded profile with `version` |
| Same, `X-Clinic-Id: <Lviv>` | 403 `Membership.PermissionDenied` |
| Same, no header | 400 `Tenant.ClinicHeaderInvalid` |
| `PUT …/profile` (Ternopil) with `receptionPhone: "0352 52"` and `mapLink: "http://x"` | 400 `Validation.Failed`, `errors` contains both fields |
| `PUT …/profile` valid, current `version` | 200, new `version`; `GET /api/v1/me` shows a new name if `clinicName` changed |
| Same request again with the old `version` | 409 `Knowledge.VersionConflict` |
| `PUT …/hours/weekly` with Monday `09:00–14:00` + `13:00–20:00` | 400, `days[0].intervals[1]` `Hours.Overlap` |
| `POST …/hours/exceptions` with an existing date | 409 `ScheduleException.DuplicateDate` |
| `POST …/hours/exceptions` with yesterday's date | 400 `Exception.DateInPast` |
| `PUT …/profile` body with `"tenantId": "<Lviv>"` | Ternopil changed, Lviv unchanged |
| `DELETE …/exceptions/{TernopilId}` with `X-Clinic-Id: <Lviv>` | 403 (role) — and as Owner of another clinic, 404 |

## 4. Web app

`cd src/FrontBuddy.UI && npm start`, sign in with the token, pick **Dev Clinic Ternopil**.

1. Sidebar → Knowledge: lands on `/knowledge/profile`; only two tabs, no counts, no completeness card; layout and texts match `KnowledgeProfile.dc.html`.
2. Change the address: the preview card updates live; "Discard changes / Save" bar appears. Discard → original value, bar hidden.
3. Change the clinic name and save: success toast, "Saved · just now", sidebar shows the new name.
4. Enter `abc` as the reception phone and save: field marked, focus moves to it, nothing saved.
5. Edit, then click the Hours tab: "Discard unsaved changes?" dialog. Stay keeps edits. Reload the browser tab while dirty: the browser asks to leave.
6. Hours tab: subtitle shows "Kyiv time (UTC+2)" (or the current offset); Wednesday shows two intervals and two timeline segments. Add a break on Monday, switch Sunday on, "Copy Mon to weekdays", save, reload: values kept.
7. Make two Monday intervals overlap: both marked, Save refused with the overlap message.
8. Exceptions: add a closed day and a short day; calendar marks red and amber; legend shown; edit and delete one; try a second exception on the same date: date error.
9. Conflict: open the Profile tab in a second browser profile, save there, then save in the first: "Someone else changed this…" with "Load latest".
10. Stop the API and save: error with "Retry", edits kept. Start the API, Retry: saved.
11. Switch clinic to **Dev Clinic Lviv** (Receptionist) and open `/knowledge/hours` by URL: "No access" state.
12. Repeat 1, 6 and 8 with `?theme=dark` and with the language switched to English: no untranslated keys, no contrast problems.

## 5. Accessibility

Component specs run axe for both tabs, the exception dialog, the save bar and the empty/error states in uk/en and light/dark: zero violations. Keyboard check: every switch, time input, calendar day and button reachable and operable; errors announced.
