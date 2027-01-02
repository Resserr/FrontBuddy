# Contract: Knowledge pages in the web app

## Routes

Under the existing shell (`signedInGuard`, `sessionGuard`, `clinicGuard`) and the existing `roleRoutes('knowledge', SETUP_ROLES, …)` in `app.routes.ts` (Receptionist/Viewer get "No access" on the same URL, unchanged).

| Path | Component | Guards | Artboard |
|---|---|---|---|
| `/knowledge` | redirect → `/knowledge/profile` | | |
| `/knowledge/profile` | `ProfileTabComponent` inside `KnowledgePageComponent` | `canDeactivate: unsavedChangesGuard` | `KnowledgeProfile.dc.html` |
| `/knowledge/hours` | `HoursTabComponent` inside `KnowledgePageComponent` | `canDeactivate: unsavedChangesGuard` | `KnowledgeHours.dc.html` |

`KnowledgePageComponent`: heading "Knowledge" (`pages.knowledge.title`), subtitle, "Saved · <time ago>" (when the open tab has `updatedOnUtc`), PrimeNG `Tabs` with two router-linked tabs, no counts, no other tabs, no completeness card.

## API usage

| Call | Service (`features/knowledge/services`) | Used by |
|---|---|---|
| `GET/PUT /api/v1/knowledge/profile` | `ProfileApiService` | Profile tab |
| `GET /api/v1/knowledge/hours`, `PUT …/weekly`, `POST/PUT/DELETE …/exceptions` | `OpeningHoursApiService` | Hours tab |

Services return typed results (`ok | validation(errors) | conflict | duplicate-date | not-found | failed`) so components never read `HttpErrorResponse`. 401 and the clinic-access 403 are already handled globally by the feature 002 interceptor; `Membership.PermissionDenied` goes to `PageAccessService.deny()` ("No access").

## Response → screen

| Situation | Screen |
|---|---|
| Loading | Skeletons in the card layout (`SystemStates.dc.html`) |
| Load fails (network/5xx) | Error state with "Try again" in the tab area |
| Profile never saved | Empty fields, clinic name filled, emergency number `103`, "Required for go-live" tag |
| Weekly never saved | Empty state with "Use a typical week" (fills Mon–Fri 09:00–18:00, Sat–Sun closed as unsaved edits) |
| No exceptions | Calendar without marks, empty line with "+ Exception" |
| Dirty | "Discard changes / Save" bar under the edited card (Policies pattern) |
| Saving | Save button loading, inputs read-only |
| 200 | Success toast, bar hidden, "Saved · just now" |
| 400 | Each `errors[].field` marked with `errors.<code>` text, focus on first invalid field, bar stays |
| 409 version | Inline message "Someone else changed this while you were editing" + "Load latest" |
| 409 duplicate date | Message on the date field in the exception dialog |
| network/5xx on save | Error message in the bar + "Retry", edits kept |
| 403 `Membership.PermissionDenied` | "No access" state |
| Leaving while dirty (tab, nav, switch clinic) | `ConfirmDialog` "Discard unsaved changes?" Stay / Discard |
| Reload/close while dirty | Browser's native leave-page prompt (`beforeunload`) |

## Translation keys (both `uk.json` and `en.json`)

- `knowledge.subtitle`, `knowledge.saved`, `knowledge.tabs.profile`, `knowledge.tabs.hours`
- `knowledge.profile.*`: section titles/subtitles, field labels, `optional`, help texts (emergency help names the service, verbatim note), `ready`, `requiredForGoLive`, `openMap`, preview (`preview.title`, `preview.question`, `preview.answer` with `{city}`, `{address}`, `{phone}` params, `preview.openOnMap`, `preview.note`)
- `knowledge.hours.*`: weekly title/subtitle (`{zone}`, `{offset}`), `copyMonToWeekdays`, `day`, `hours`, `closed`, `open`, `addBreak`, `removeInterval`, `typicalWeek`, `notSetTitle`, `notSetText`, exceptions title/subtitle, `addException`, legend, `closedLabel`, `differentHours`, dialog labels, `emptyExceptions`, `prevMonth`, `nextMonth`, `deleteException`, `editException`
- `knowledge.save.*`: `save`, `discard`, `saved`, `failed`, `retry`, `conflictTitle`, `conflictText`, `loadLatest`, `leaveTitle`, `leaveText`, `stay`, `leave`
- `errors.validation.<code>` for every field code in [data-model.md](../data-model.md)
- `timeZones.Europe/Kyiv`
- Weekday and month names come from `Intl` in the active language, not keys.
