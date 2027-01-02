# Feature Specification: Clinic Profile and Opening Hours

**Feature Branch**: `003-clinic-profile-hours`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "Clinic profile and opening hours (API + web app). Profile: clinic name, city, address, map link, reception phone, optional second phone, emergency number, urgent message text, privacy notice link. Opening hours: weekly schedule with several intervals per day and closed days, plus date exceptions (closed or different hours) that override the week. The clinic time zone is data on the tenant, never a constant. Owner and Administrator can view and edit; other roles get 403 from the API and the "No access" state in the app. Every read and write is scoped to the clinic from X-Clinic-Id. Validate phones, links, overlapping intervals and duplicate exception dates. Handle loading, empty, unsaved changes, save errors and two people editing at once. Seed the dev clinics. Texts in uk and en. UI must match docs/design/source/KnowledgeProfile.dc.html and KnowledgeHours.dc.html in layout, texts and states, light and dark; build with PrimeNG and docs/design/tokens.md, don't copy their HTML. Show only the Profile and Hours tabs; leave out the completeness card and tab counts until that data exists. Out of scope: booking reasons, services, dentists, FAQ, policies, documents, bot, CI/CD."

## Scope

API and web app. This feature adds the first clinic-owned knowledge data: the clinic profile (including the emergency block and privacy link) and the clinic's opening hours (weekly schedule and date exceptions), with screens to view and edit them.

In scope: storing, reading and editing the profile and the opening hours of the selected clinic; the clinic's time zone as stored clinic data; validation; the "Knowledge" page header and tab bar with only the **Profile** and **Hours** tabs; the "How the patient sees it" preview card on the Profile tab; loading, empty, unsaved-changes, save-error, conflict and no-access states; development seed data for both dev clinics; Ukrainian and English texts; light and dark themes.

Out of scope: booking reason categories, services, dentists, FAQ, policies, documents, the knowledge completeness card, tab counts, the bot and anything it does with this data (system prompt, urgent template sending, "when to expect a reply"), per-language translations of the urgent text (the design points to "Languages and retention", a later feature), the go-live checklist, audit log, and CI/CD.

## Clarifications

### Session 2026-12-26

- Q: The designs show "Saved · 2 min ago" but no Save button. Explicit save or autosave? → A: Explicit save. A "Discard changes / Save" bar (styled like the one in `KnowledgePolicies.dc.html`) appears only while the Profile tab or the weekly schedule has unsaved changes; with no changes the page looks exactly like the artboards. Exceptions save from their own add/edit form. No autosave.
- Q: Can Owners/Administrators change the clinic's time zone in this feature? → A: No. The time zone is stored on the clinic, set at clinic creation or seeding (existing clinics get `Europe/Kyiv`), and shown read-only in the weekly schedule subtitle with its UTC offset for the current date. Changing it is out of scope.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Owner fills in the clinic profile (Priority: P1)

A clinic owner opens **Knowledge → Clinic profile**. They see three sections, as in the design: **Basics** (clinic name, city, address, map link, reception phone, optional second phone), **Emergency help** (emergency number, urgent message text) and **Privacy** (privacy notice link), plus a "How the patient sees it" card that previews a sample bot answer built from the address, map link and reception phone they entered. They fill in or correct the fields and save. The page confirms the save and shows when it was last saved. After a reload the saved values are shown.

**Why this priority**: the profile and emergency text are required for go-live and are what the bot will use for address, phone and urgent replies. Nothing else in Knowledge is useful without it.

**Independent Test**: sign in as the dev user in the clinic where they are Owner, open the Profile tab, change every field, save, reload, and verify the values; verify the other dev clinic's profile did not change.

**Acceptance Scenarios**:

1. **Given** an Owner or Administrator in the selected clinic, **When** they open the Profile tab, **Then** the clinic's current profile is shown in the three sections and the preview card, with labels, help texts and layout as in `KnowledgeProfile.dc.html`.
2. **Given** the Profile tab with edits, **Then** a "Discard changes / Save" bar appears; **When** the user saves valid values, **Then** the profile is stored for the selected clinic only, a success confirmation is shown, and the "Saved · <time ago>" indicator in the page header updates.
3. **Given** the Profile tab, **When** the user changes the address, map link or reception phone, **Then** the preview card updates immediately to show the entered values (before saving).
4. **Given** a clinic whose profile has never been filled in beyond the clinic name, **When** the Profile tab opens, **Then** the empty fields are shown empty (no sample values), the clinic name is pre-filled from the clinic, and the emergency section shows a "Required for go-live" status instead of "Ready" until the emergency number and urgent text are filled in.
5. **Given** the emergency section, **When** the emergency number and urgent message are both filled in and saved, **Then** the section shows the "Ready" status from the design.
6. **Given** a new clinic, **When** the profile is first shown, **Then** the emergency number is pre-filled with the default for the clinic's country (103 for Ukraine) and the help text names that service, as in the design.

---

### User Story 2 - Owner sets the weekly opening hours (Priority: P1)

The owner opens **Knowledge → Opening hours**. The **Weekly schedule** card lists Monday to Sunday. For each day they switch it open or closed, set one or more time intervals (for example 09:00–13:00 and 14:00–20:00 for a lunch break), and see a timeline bar of the day. They can copy Monday's hours to all weekdays. The card subtitle shows the clinic's time zone. They save, and the schedule is kept.

**Why this priority**: opening hours are required for go-live and are the basis for every later "are you open" and "when will you reply" answer.

**Independent Test**: on the Hours tab, close Sunday, give Wednesday two intervals, copy Monday to weekdays, save, reload and verify; try overlapping intervals and verify the save is refused with a clear message.

**Acceptance Scenarios**:

1. **Given** the Hours tab, **When** it opens, **Then** the weekly schedule shows seven rows (Monday first) with an open/closed switch, the day's intervals, an "Add break" action and a timeline bar (06–24), and the subtitle names the clinic's time zone, as in `KnowledgeHours.dc.html`.
2. **Given** an open day, **When** the user adds a break, **Then** the day's interval is split into two intervals the user can edit; a day can hold several intervals.
3. **Given** an open day, **When** the user switches it off, **Then** the row shows "Closed" and its intervals are not stored as opening time; switching it back on restores a default interval.
4. **Given** Monday's hours, **When** the user chooses "Copy Mon to weekdays", **Then** Tuesday–Friday get Monday's open/closed state and intervals (Saturday and Sunday are unchanged), as an unsaved change.
5. **Given** a day with intervals that overlap or touch out of order (e.g. 09:00–14:00 and 13:00–20:00), or an interval whose end is not after its start, **When** the user tries to save, **Then** the save is refused, the offending day and intervals are marked, and a translated message explains the problem. The API refuses the same data on its own.
6. **Given** a clinic with no opening hours stored, **When** the Hours tab opens, **Then** an empty state explains that hours are not set yet and offers to start from a typical schedule (Mon–Fri open 09:00–18:00, Sat–Sun closed) that the user can edit before saving; nothing is stored until they save.

---

### User Story 3 - Owner adds holidays and exceptions (Priority: P2)

On the Hours tab, the **Exceptions and holidays** card shows a month calendar with exception days marked (closed in red, different hours in amber) and a list of upcoming exceptions with date, name and either "Closed" or the hours. The owner adds an exception for a date, gives it a short name, and marks it closed or sets different intervals. They can edit or delete an exception. Exceptions take priority over the weekly schedule for that date.

**Why this priority**: holidays matter for correct answers, but a clinic can go live with only the weekly schedule.

**Independent Test**: add a closed exception and a shorter-hours exception, verify they appear in the calendar and list, edit one, delete one, try a second exception on the same date and verify it is refused.

**Acceptance Scenarios**:

1. **Given** the exceptions card, **When** the user chooses "+ Exception", **Then** they can enter a date, a name and either "Closed" or one or more intervals, and save it.
2. **Given** saved exceptions, **When** the card is shown, **Then** the calendar marks closed dates and different-hours dates with the colours and legend from the design, can move between months, and the list shows exceptions from today onward in date order.
3. **Given** an existing exception, **When** the user edits or deletes it, **Then** the change is stored for the selected clinic only.
4. **Given** an exception already on a date, **When** the user adds another exception for the same date, **Then** it is refused with a "There is already an exception on this date" message, both in the app and by the API.
5. **Given** an exception with different hours, **When** its intervals overlap or an end is not after its start, **Then** it is refused like the weekly schedule.
6. **Given** a clinic with no exceptions, **When** the card is shown, **Then** the calendar shows no marks and the list shows a short empty message with the "+ Exception" action.

---

### User Story 4 - Only owners and administrators can see and change knowledge (Priority: P1)

A receptionist or viewer cannot open the profile or hours. In the app, opening these pages (from a link or by URL) shows the "No access" state from the system-states design. The API refuses every read and write of this data for those roles with 403, and every request only ever touches the clinic selected in the `X-Clinic-Id` header.

**Why this priority**: tenant isolation and the permission matrix are non-negotiable; this must hold from the first piece of clinic data.

**Independent Test**: as the dev user in the clinic where they are Receptionist, open the Knowledge pages and verify "No access"; call the API endpoints directly with that clinic and verify 403; call them with the Owner clinic and verify only that clinic's data is returned and changed.

**Acceptance Scenarios**:

1. **Given** a Receptionist or Viewer in the selected clinic, **When** they open Knowledge → Profile or Hours, **Then** the "No access" state is shown with their role, and no knowledge request is needed to show it.
2. **Given** a Receptionist or Viewer, **When** they call any read or write of profile or hours, **Then** the API answers 403 and changes nothing.
3. **Given** an Owner or Administrator, **When** they call any read or write, **Then** only the clinic from the verified `X-Clinic-Id` membership is read or changed; no clinic id is accepted from the body or query string.
4. **Given** the sidebar, **When** the user is Receptionist or Viewer, **Then** the Knowledge item is hidden or leads to "No access", consistent with the existing role rules for Setup items.

---

### User Story 5 - Edits are not lost and not silently overwritten (Priority: P2)

The owner edits the profile and tries to leave the tab or page before saving. The app warns that there are unsaved changes and lets them stay or discard. If saving fails (network or server error) their edits stay on screen with an error and a way to retry. If another person saved the same section in the meantime, the save is refused with a clear message, and the user can reload the latest version (losing their edits) or keep their edits on screen to copy them.

**Why this priority**: clinics often have an owner and an administrator editing the same data; silently overwriting emergency text would be dangerous.

**Independent Test**: edit and navigate away (warning shown); simulate a failed save (edits kept, error shown); open the same tab in two browsers, save in one, then save in the other and verify the conflict message.

**Acceptance Scenarios**:

1. **Given** unsaved edits on the Profile or Hours tab, **When** the user switches tab, follows a link, switches clinic or closes/reloads the browser tab, **Then** they are asked to confirm discarding their changes.
2. **Given** unsaved edits, **When** the save fails because the API is unreachable or answers with a server error, **Then** the edits stay on screen, a translated error is shown (per the system-states design) and the user can retry.
3. **Given** a save rejected by validation, **When** the response arrives, **Then** each invalid field is marked with its translated message and focus moves to the first invalid field.
4. **Given** two people editing the same profile or schedule, **When** the second one saves after the first, **Then** the save is refused as a conflict, nothing is overwritten, and the user sees "Someone else changed this while you were editing" with "Load latest" (discarding their edits) as the action.
5. **Given** the data is loading, **When** the tab is shown, **Then** skeleton placeholders from the system-states design are shown; **When** loading fails, **Then** an error state with "Try again" is shown.

---

### User Story 6 - Developers get realistic data out of the box (Priority: P3)

When the API starts in Development, both dev clinics have a profile, a time zone, a weekly schedule and a few exceptions, so the screens can be tried without typing data.

**Why this priority**: speeds up development and design review; no user value in production.

**Independent Test**: reset the local database, start the API in Development, open both clinics and verify seeded data; restart and verify seeding does not duplicate or overwrite edited data.

**Acceptance Scenarios**:

1. **Given** a fresh development database, **When** the API starts in Development, **Then** the Ternopil dev clinic has a full profile, Kyiv time zone, a weekly schedule like the design's and a few exceptions, and the Lviv dev clinic has a profile and schedule too.
2. **Given** seeded clinics already exist, **When** the API restarts, **Then** seed data is not duplicated and edits made through the app are not overwritten.
3. **Given** any non-Development environment, **When** the API starts, **Then** no seed data is written.

### Edge Cases

- The clinic name on the Profile tab is the clinic's name shown in the sidebar and clinic picker; saving a new name updates them on the next "who am I" load (or immediately in the current tab).
- Empty optional fields (second phone) are saved as empty, not as an empty string that fails phone validation.
- Phone numbers entered with spaces, dashes or brackets are accepted and stored in one normalised international form (e.g. `+380352521470`) and shown formatted. Numbers without a country code are refused with a message asking for one (e.g. `+380…`).
- The emergency number is a short service number (e.g. `103`, `112`), not a full phone, and accepts 2–6 digits only.
- Links must be absolute `https://` addresses (an `http://` link is refused with a message). The map link and privacy link each have an "open" action only when valid.
- Text fields have upper limits (clinic name 100, city 100, address 300, urgent text 1,000 characters, links 2,000); the urgent text field shows the limit as it nears it. Leading and trailing spaces are trimmed; a field of only spaces counts as empty.
- An interval ending at midnight is entered as 24:00 (or 00:00 as end) and treated as end of day; intervals crossing midnight are not supported and are refused.
- Times use 24-hour HH:MM with 5-minute steps; a day may have at most 4 intervals.
- An exception's date can be in the past only when editing an existing one; new exceptions must be today or later in the clinic's time zone. Past exceptions are kept but not shown in the upcoming list (the calendar still marks them).
- "Today" and calendar months follow the clinic's time zone, not the browser's.
- An exception on a day the weekly schedule has closed may set different hours (opening on an unusual day).
- The user switches clinic with unsaved edits: the unsaved-changes warning applies before the switch.
- The user's role changes to Receptionist while editing: the next save gets 403 and the "No access" state is shown.
- The selected clinic is removed while editing: the existing "clinic not accessible" handling from feature 002 applies.
- Very long names or texts are wrapped, not cut, in the preview card and exception list.

## Requirements *(mandatory)*

### Functional Requirements

**Data and tenancy**

- **FR-001**: The system MUST store one profile per clinic with: clinic name, city, address, map link, reception phone, optional second phone, emergency number, urgent message text and privacy notice link.
- **FR-002**: The clinic name in the profile MUST be the clinic's existing name (one value), so the sidebar, clinic picker and profile always agree.
- **FR-003**: The system MUST store per clinic a weekly schedule: for each of the seven days, either closed or a list of one or more opening intervals (start time, end time).
- **FR-004**: The system MUST store per clinic a list of date exceptions: date, short name, and either closed or one or more intervals. An exception replaces the weekly schedule for its date.
- **FR-005**: Each clinic MUST have a time zone stored as clinic data (an IANA zone such as `Europe/Kyiv`). All opening times and exception dates are local times in that zone. No time zone may be hardcoded in the API or the app. In this feature the time zone is read-only: the weekly schedule subtitle shows it with its UTC offset for the current date (e.g. "Kyiv time (UTC+2)"); it cannot be changed from the app.
- **FR-006**: Every read and write of profile, schedule and exceptions MUST be scoped to the clinic of the caller's verified membership selected via the `X-Clinic-Id` header; a clinic id MUST NOT be read from a body or query string.
- **FR-007**: Only Owners and Administrators MAY read or change the profile, schedule and exceptions. Any other role MUST get 403 and nothing MUST change. (When the bot and booking features need this data later, they read it through their own paths, not these staff endpoints.)

**Validation (enforced by the API; the app shows the same rules before saving)**

- **FR-008**: Clinic name, city, address, reception phone, emergency number and urgent message text MUST be required to save the profile; map link, second phone and privacy link MAY be empty. [Assumption: go-live requires all of them; that check belongs to the go-live feature.]
- **FR-009**: Phone numbers MUST be valid international numbers (with country code), stored normalised; the emergency number MUST be 2–6 digits.
- **FR-010**: Map and privacy links MUST be absolute `https://` URLs.
- **FR-011**: Text lengths MUST respect the limits in Edge Cases; surrounding whitespace is trimmed.
- **FR-012**: Within one day or one exception, intervals MUST NOT overlap, each end MUST be after its start, intervals MUST be within 00:00–24:00 on that day, at most 4 per day, and an open day MUST have at least one interval.
- **FR-013**: A clinic MUST NOT have two exceptions on the same date.
- **FR-014**: Validation failures MUST be returned per field with a stable error code the app translates; the app MUST mark each invalid field with its message.

**Saving and concurrency**

- **FR-015**: Profile and opening hours MUST be saved as whole units: the profile as one save, the weekly schedule as one save, and each exception as its own create/edit/delete. A save either fully succeeds or changes nothing. Saving is always explicit; nothing is saved automatically.
- **FR-015a**: While the Profile tab or the weekly schedule has unsaved changes, the app MUST show a "Discard changes / Save" bar styled like the one in `KnowledgePolicies.dc.html`; with no unsaved changes the bar MUST NOT be shown. "Discard changes" restores the last loaded values. Exceptions are saved or cancelled from their own add/edit form.
- **FR-016**: Every save of the profile, the weekly schedule or an exception MUST carry the version the user loaded; if the stored version has changed since, the save MUST be refused as a conflict (409) and nothing overwritten.
- **FR-017**: After a successful save the app MUST show a translated success confirmation and update the "Saved · <time ago>" indicator with the time of the last successful save of the current tab's data.
- **FR-018**: With unsaved changes, the app MUST ask for confirmation before leaving the tab, the Knowledge page, switching clinic, or unloading the browser tab.
- **FR-019**: A failed save (network, server error) MUST keep the user's edits on screen with an error and a retry; a conflict MUST offer "Load latest".

**Web app: layout and states**

- **FR-020**: The Knowledge page MUST show the heading, subtitle and tab bar from the designs with only two tabs, **Clinic profile** and **Opening hours**, without counts. Other tabs and the knowledge completeness card MUST NOT be shown.
- **FR-021**: The Profile tab MUST match `KnowledgeProfile.dc.html` (Basics, Emergency help with lock icon on the verbatim-text label and "Ready"/required status, Privacy, "How the patient sees it" preview card) in layout, texts and states, in light and dark themes, built from the design-system components and tokens.
- **FR-022**: The Hours tab MUST match `KnowledgeHours.dc.html` (weekly schedule with switches, interval inputs, add-break action, timeline bars, "Copy Mon to weekdays"; exceptions card with month calendar, legend and list) in layout, texts and states, in light and dark themes.
- **FR-023**: Each tab MUST have loading (skeletons), load-error (with "Try again"), empty, unsaved-changes, saving, save-error, validation-error and conflict states, using the patterns from `SystemStates.dc.html` where the design defines one.
- **FR-024**: Receptionists and Viewers MUST see the "No access" state on both tabs (the existing role rule for Setup/knowledge pages).
- **FR-025**: The preview card MUST be built only from the values on screen and translated fixed text; it MUST NOT call the bot or any AI.
- **FR-026**: The map link MUST offer an "Open map" action that opens the link in a new browser tab when the link is valid.

**Language, accessibility, privacy**

- **FR-027**: Every text in this feature, including validation and error messages, weekday and month names, MUST exist in Ukrainian and English. Clinic-entered values (name, address, urgent text) are shown as entered, not translated.
- **FR-028**: The screens MUST meet WCAG AA: every input labelled, switches with accessible names stating the day and state, keyboard-operable calendar and time inputs, visible focus, errors announced, and status colours (closed/different hours/ready) never the only signal.
- **FR-029**: Logs MUST NOT contain profile field values beyond ids (no phones or texts); the browser MUST NOT persist this data.

**Development data**

- **FR-030**: In Development only, startup MUST seed both dev clinics with a time zone (`Europe/Kyiv`), a profile, a weekly schedule and (for Ternopil) a few exceptions, without duplicating data or overwriting edits on restart.

### Key Entities

- **Clinic (Tenant)**: existing. Gains its time zone and the profile fields (or owns a one-to-one profile). Its name is the profile's clinic name.
- **Clinic profile**: city, address, map link, reception phone, second phone, emergency number, urgent message text, privacy notice link; a version for conflict detection; last-updated time.
- **Weekly schedule**: per clinic, seven day entries (day of week, open/closed, ordered intervals); a version; last-updated time.
- **Opening interval**: start and end local times within one day.
- **Date exception**: per clinic, a unique date, a short name, closed or ordered intervals; a version.

None of these hold patient data, so retention and `/delete` do not apply.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An owner can fill in a complete profile and a full weekly schedule with one break day and two holidays in under 10 minutes, without help.
- **SC-002**: 100% of profile, schedule and exception reads and writes by Receptionists or Viewers are refused, and 0 requests read or change another clinic's data (verified by automated tests for every operation).
- **SC-003**: 100% of the validation rules (phones, links, required fields, overlapping intervals, duplicate exception dates, lengths) are enforced by the API even when the app is bypassed.
- **SC-004**: In a two-editor test, 0 saves silently overwrite another person's change; every such case shows the conflict message.
- **SC-005**: No unsaved edit is lost without a confirmation when leaving the page, switching tab or switching clinic.
- **SC-006**: Every screen and state of this feature passes automated accessibility checks with no violations, in both languages and both themes.
- **SC-007**: A design reviewer comparing the screens with the two artboards finds no differences in layout, text or states other than the agreed omissions (other tabs, tab counts, completeness card).
- **SC-008**: After a fresh local start, both dev clinics show seeded profile and hours with no manual setup.

## Assumptions

- The existing sign-in, clinic selection, `X-Clinic-Id` verification and "No access" handling from features 001 and 002 are reused unchanged.
- The page lives under the existing **Knowledge** navigation item; its route opens the Profile tab by default.
- Default emergency number per country: only Ukraine (103) is needed for the pilot; the country is taken as Ukraine for existing clinics. A country field is not added in this feature.
- Changing a clinic's time zone is out of scope (no selector in the app). Clinic creation is done by the platform admin outside this feature; new clinics get the default time zone chosen at creation (seed uses `Europe/Kyiv`). Existing clinics get `Europe/Kyiv` in the data migration.
- The urgent message text is one text in the clinic's default language; translations come with the "Languages and retention" feature (the help text in the design already points there).
- Audit log entries for these changes are not required (the product audit list covers bot settings, not knowledge).
- The "Saved · time ago" indicator reflects the last successful save of the open tab's data, not of all knowledge.
- Exceptions list shows upcoming exceptions; past exceptions are kept and remain editable from the calendar.
- No live (push) update of other editors' screens; conflicts are detected on save.
