# Feature Specification: Web App Sign-in and Clinic Selection

**Feature Branch**: `002-web-signin-clinic-picker`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Web app sign-in and clinic selection (UI only, uses the existing GET /api/v1/me). Sign-in page and clinic picker. In development, sign in with a locally issued dotnet user-jwts token, behind one auth service so Entra External ID can replace it later; the dev sign-in must not be in production builds. After sign-in, load /me and show the real user, clinic and role in the sidebar and top bar. Send the bearer token and X-Clinic-Id with API calls. Skip the picker when the user has one clinic; allow switching clinics; support sign out. Protect routes. Handle 401, 403, no clinics and API unavailable. Texts in uk and en. UI: docs/design/source/SignIn.dc.html, ClinicPicker.dc.html, Sidebar.dc.html, Topbar.dc.html, SystemStates.dc.html. Out of scope: real Entra sign-in, invites, CI/CD."

## Clarifications

### Session 2026-12-25

- Q: Where is the selected clinic kept, and when does "last used" apply? → A: The selected clinic is kept per browser tab, so two tabs can work in different clinics. The remembered "last used" clinic is applied only on a new sign-in, never to switch a tab that already has a clinic.
- Q: How is the remembered "last used" clinic kept from being applied to another person on the same browser? → A: The browser may store the user's internal FrontBuddy user id (from "who am I") next to the last clinic id. The last clinic is applied only when that stored id equals the signed-in user's id.
- Q: What happens when someone opens, by direct link, a page their role can't use? → A: The "No access" state from `SystemStates.dc.html` is shown on that route, with their role and a link to the default work page. No redirect, no API call needed first.
- Q: How closely must screens follow the designs? → A: Every screen in this feature, the sign-in page included, matches its artboard in `docs/design/source` in layout, texts and states, in light and dark, except parts there is no data for. The development token form is a small, clearly marked developer-only area added to the sign-in page, not a replacement for it.
- Q: When a signed-in user opens the app in a new browser tab, is that tab already signed in? → A: Yes, the sign-in is shared across the browser's tabs. A new tab has no selected clinic yet, so it selects one like a new sign-in: one clinic → that clinic; several → the last used clinic if it belongs to this user and is still accessible, otherwise the picker. A tab that already has a clinic is never switched by "last used".

## Scope

Web app only. No backend changes: the app uses the existing "who am I" endpoint (`GET /api/v1/me`, contract in `specs/001-identity-tenant-foundation/contracts/get-me.md`) and the existing clinic-selection header rules (`contracts/http-headers.md`).

In scope: the sign-in page, a development-only sign-in with a locally issued token, a single sign-in boundary that the real identity provider will later plug into, loading the signed-in user, the clinic picker, clinic switching, sign out, route protection, the real user/clinic/role in the sidebar and top bar, and the error and empty states listed below, in Ukrainian and English.

Out of scope: real Microsoft Entra External ID sign-in, invitations and the invite sign-in variant (`SignInInvite`), the platform-admin area, CI/CD, and any per-clinic data the "who am I" endpoint does not return (see Assumptions).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Developer signs in and lands in their clinic (Priority: P1)

A developer running the app locally opens it, is sent to the sign-in page, and signs in with a token they issued locally for a development user. The app loads who they are. If they belong to exactly one clinic, they go straight to the work area of that clinic. The sidebar and top bar show their real name, initials, the clinic's name and their role in it, and every clinic-scoped request the app makes carries their sign-in and the selected clinic.

**Why this priority**: nothing else in the web app can be built or tried against the real API until a person can sign in and the app knows which clinic it is working in.

**Independent Test**: start the API and the app locally, issue a token for a user with one clinic, sign in, and verify the app opens the default work page with the real name, clinic and role shown, and that clinic-scoped requests carry the sign-in and that clinic.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they open any page of the app, **Then** they are taken to the sign-in page, and after signing in they return to the page they originally asked for.
2. **Given** a development build on the sign-in page, **When** the developer submits a valid locally issued token in the developer-only area, **Then** the app loads who they are and leaves the sign-in page.
3. **Given** a signed-in user with exactly one accessible clinic, **When** sign-in completes, **Then** the clinic picker is skipped and that clinic is selected.
4. **Given** a selected clinic, **When** the shell is shown, **Then** the sidebar shows the clinic's name and the user's role there, and the top bar shows the user's display name, initials and role label, all taken from the "who am I" response (no sample data).
5. **Given** a selected clinic, **When** the app calls any API endpoint, **Then** the request carries the user's sign-in; and **When** the endpoint is clinic-scoped, **Then** the request also identifies the selected clinic in the dedicated clinic header, never in the body or query string.
6. **Given** the development sign-in page, **When** the developer submits an empty, malformed, expired or rejected token, **Then** they stay on the sign-in page and see a clear message that the token was not accepted.
7. **Given** a signed-in user, **When** they reload the browser tab, **Then** they stay signed in, in the same clinic, until the token expires or they sign out.

---

### User Story 2 - Staff member with several clinics picks and switches clinic (Priority: P1)

A staff member who works for more than one clinic signs in and sees the clinic picker: a greeting with their name, one card per clinic with the clinic's name and their role there, and the clinic they used last marked. They pick one and land in its work area. Later they use "Switch clinic" in the sidebar to go back to the picker and choose another; the shell then shows the new clinic and role.

**Why this priority**: the seeded development user and many real receptionists belong to several clinics; picking the wrong clinic or mixing clinics' data is the main risk this feature prevents.

**Independent Test**: sign in as the seeded development user (two clinics, different roles), verify the picker lists both with the right roles, pick one, verify the shell, switch to the other, and verify the shell and clinic-scoped requests now use the second clinic.

**Acceptance Scenarios**:

1. **Given** a user with two or more accessible clinics and no remembered clinic, **When** sign-in completes, **Then** the clinic picker is shown, listing every accessible clinic with its name, initials and the user's role, in the order the API returns them.
2. **Given** the picker, **When** the user opens a clinic, **Then** that clinic becomes selected and the user lands on the default work page (or the page they originally asked for).
3. **Given** a user who selected a clinic before and that clinic is still accessible, **When** they sign in again on the same browser, **Then** that clinic is selected automatically and the picker is skipped; it is marked as the last used clinic when the picker is opened.
3a. **Given** a signed-in user with several clinics, **When** they open the app in a new tab, **Then** the tab is already signed in and opens in the last used clinic (or the picker if there is none for this user).
3b. **Given** two tabs of the same signed-in user, **When** the user switches clinic in one tab, **Then** the other tab keeps working in its own clinic until it is switched there.
4. **Given** a user with two or more clinics, **When** they choose "Switch clinic" in the sidebar, **Then** the picker opens; choosing another clinic updates the sidebar and top bar and all later clinic-scoped requests use the new clinic, and nothing from the previous clinic stays on screen.
5. **Given** a user with exactly one clinic, **When** the sidebar is shown, **Then** the "Switch clinic" action is not offered.
6. **Given** the picker, **When** the user chooses "Sign out", **Then** they are signed out (Story 3).

---

### User Story 3 - Staff member signs out (Priority: P2)

A signed-in staff member opens the account menu in the top bar (or uses "Sign out" on the picker) and signs out. The app forgets their sign-in and selected session and returns to the sign-in page. Pages of the work area are no longer reachable without signing in again.

**Why this priority**: required for shared front-desk computers, but the app is usable for development without it.

**Independent Test**: sign in, sign out from the account menu, verify the sign-in page is shown, then use the browser's Back button and a direct link to a work page and verify both lead back to sign-in.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they choose "Sign out", **Then** their sign-in is discarded, the in-memory user and clinic data is cleared, and the sign-in page is shown.
2. **Given** a user who has signed out, **When** they navigate Back or open a work page link, **Then** they are taken to the sign-in page.
3. **Given** a user who has signed out, **When** a different user signs in on the same browser, **Then** the previous user's remembered clinic is not applied to them, because the stored user id does not match theirs.

---

### User Story 4 - The app explains what went wrong instead of breaking (Priority: P2)

When sign-in expires, the user has no clinics, a clinic is no longer accessible, the account is not active, or the API cannot be reached, the user sees a clear, translated state matching the system-states design, with the one action that helps (sign in again, retry, pick another clinic, sign out).

**Why this priority**: these cases will happen during the pilot (expired tokens, removed memberships, deploys), and without them users see blank screens.

**Independent Test**: for each case, simulate the API response (401, 403 with each code, empty clinic list, unreachable API) and verify the matching state and action.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** any API call is rejected as unauthenticated (401), **Then** the sign-in is discarded and the user is taken to the sign-in page with a "Your session has ended, please sign in again" message, and after signing in returns to the page they were on.
2. **Given** a signed-in user with zero accessible clinics, **When** "who am I" loads, **Then** the app shows a "No clinic access" state explaining that a clinic owner must invite them, showing the signed-in email, with "Sign out" as the action. No work pages are reachable.
3. **Given** a selected clinic, **When** a clinic-scoped call is rejected because the clinic is not accessible (403, clinic not accessible), **Then** the app reloads "who am I", forgets that clinic, tells the user they no longer have access to it, and continues as after sign-in (auto-select if one clinic is left, picker if several, "No clinic access" if none).
4. **Given** a user whose account is not active, **When** "who am I" is rejected (403, user not active), **Then** the app shows an "Account not active" state with "Sign out"; it does not loop back to sign-in automatically.
5. **Given** a first sign-in whose email is already linked to another account, **When** "who am I" is rejected (409), **Then** the app shows "This sign-in can't be linked to an account" with "Sign out", without further details.
6. **Given** the API is unreachable or returns a server error, **When** the app loads "who am I", **Then** it shows an "API unavailable" error state with "Try again", keeps the sign-in, and does not send the user to the sign-in page.
7. **Given** a signed-in Receptionist or Viewer, **When** they open a Setup page (or any page their role can't use) by direct link, **Then** the "No access" state from the system-states design is shown on that route with their role and a link back to the default work page.
7a. **Given** a signed-in user, **When** the API denies a request for a reason other than clinic access (403), **Then** the same "No access" state is shown.
8. **Given** "who am I" is loading, **When** the shell or picker is shown, **Then** loading placeholders are shown instead of sample or empty user and clinic data.

---

### User Story 5 - Sign-in works in the user's language (Priority: P3)

The sign-in page, picker, shell labels and every state in this feature are available in Ukrainian and English. The user can switch the interface language on the sign-in page and in the top bar, and the choice is kept.

**Why this priority**: the interface language switch already exists in the shell; this story only ensures the new screens follow it.

**Independent Test**: switch to English on the sign-in page, sign in, verify the picker, shell and an error state are in English; switch to Ukrainian in the top bar and verify the same screens.

**Acceptance Scenarios**:

1. **Given** the sign-in page, **When** the user switches between Ukrainian and English, **Then** all texts on the page change and the choice persists into the signed-in app.
2. **Given** any state in this feature, **When** it is shown, **Then** no text is hardcoded in one language; role names use the same labels as the rest of the app.

---

### Edge Cases

- The token expires while the user is working: the next API call returns 401 and Story 4 scenario 1 applies; unsaved input on the page is not promised to survive.
- The remembered clinic is no longer in the user's clinic list: it is forgotten silently and the normal selection rules apply.
- The user's role in the selected clinic changed since the last load: the shell shows the role from the latest "who am I" load (on sign-in, reload, clinic switch or clinic-access rejection).
- The user opens the picker or sign-in page while already signed in: an already signed-in user visiting the sign-in page goes to the work area; a user with one clinic visiting the picker is sent to the work area.
- A link to a work page is opened while signed out: the target page is remembered only if it is a page inside the app (no redirects to other sites).
- Several tabs are open and the user signs out in one: the other tabs find out at their next API call or reload (401 or no sign-in) and go to sign-in. Live cross-tab sync is not required.
- Several tabs are open in different clinics: each tab keeps its own selected clinic and sends only that clinic with its requests. Switching in one tab updates "last used" but never changes another tab's clinic. A newly opened tab shares the sign-in and starts in the last used clinic.
- A platform admin with zero clinics: the "No clinic access" state is shown; the top bar may show the platform-admin label. A platform-admin area is out of scope.
- Very long clinic or user names: truncated with the full text available on hover/focus, as in the designs.
- "Sign in with Microsoft" before the real provider exists: in every build the button is shown as in the design, and choosing it shows a translated "Sign-in is not available yet" message. Production builds have no developer-only area.

## Requirements *(mandatory)*

### Functional Requirements

**Sign-in boundary**

- **FR-001**: All sign-in, sign-out and "current sign-in" logic MUST sit behind one sign-in boundary in the web app. Pages, guards and request handling MUST depend only on that boundary, so that adding Microsoft Entra External ID later replaces the boundary's implementation without changing them.
- **FR-002**: In development builds, the sign-in page MUST add a small, clearly marked developer-only area (labelled as development-only, visually separate from the designed sign-in card content) where the developer pastes a token issued locally with `dotnet user-jwts` (the command from the repo `CLAUDE.md` is shown as a hint). The rest of the page stays exactly as designed. The token is accepted only if "who am I" succeeds with it.
- **FR-003**: The developer-only area (its form, texts and code) MUST NOT be included in production builds. In all builds the "Sign in with Microsoft" button from the design MUST be shown; until real sign-in exists it shows a translated "not available yet" message.
- **FR-004**: The sign-in MUST be shared by all tabs of the browser and kept across reloads until sign-out, expiry or rejection by the API. The selected clinic MUST be kept per browser tab, so different tabs can work in different clinics. Only these may be kept in the browser: the sign-in token, the per-tab selected clinic id, the last used clinic id together with the internal FrontBuddy user id it belongs to, and the interface language. No names, emails or patient data.
- **FR-005**: Sign-out MUST discard the token, the tab's selected clinic, the loaded user and clinic data, and any clinic-scoped data held in memory, then show the sign-in page. The remembered last clinic MAY stay, but MUST be applied only when its stored user id equals the signed-in user's id.

**Loading the user and selecting a clinic**

- **FR-006**: After sign-in and on every app start with a kept sign-in, the app MUST load "who am I" and use only its response for the user's name, email, platform role and the list of clinics with roles.
- **FR-007**: With exactly one accessible clinic, the app MUST select it without showing the picker.
- **FR-008**: With two or more clinics and no clinic selected in the tab, the app MUST, only on a new sign-in or in a new tab (signed in, no clinic yet), select the remembered last clinic if it belongs to this user (FR-005) and is still in the list; otherwise it shows the clinic picker. A tab that already has a selected clinic keeps it while it is still in the list. Every clinic selection updates the last used clinic and its user id.
- **FR-009**: The clinic picker MUST match `ClinicPicker.dc.html` for the parts this feature has data for: the signed-in user (initials, name, email, "Sign out"), a greeting with the user's first name and the number of clinics, one card per clinic (initials, name, role, "Last used" marker, "Open"), and the "Don't see your clinic? Ask its owner to send an invitation to this address" note.
- **FR-010**: Users with two or more clinics MUST be able to switch clinic from the sidebar's "Switch clinic" action at any time. Switching MUST clear on-screen and in-memory data of the previous clinic and go to the default work page.
- **FR-011**: The selected clinic id MUST always be one returned by the latest "who am I" response; the app MUST NOT accept a clinic id from a URL or any other input.

**Shell**

- **FR-012**: The sidebar MUST show the selected clinic's name, initials and the user's role there (per `Sidebar.dc.html`); the top bar MUST show the user's display name, initials and role label (per `Topbar.dc.html`), with "Platform admin" when the user's platform role is Admin. Sample data MUST NOT appear in production builds.
- **FR-013**: The top bar account menu MUST offer "Sign out".
- **FR-014**: Navigation items and actions MUST be shown or hidden by the user's role in the selected clinic per the permission matrix in `docs/product.md` (Setup items for Owner and Administrator only). A page the role can't use, opened by direct link, MUST show the "No access" state (FR-024) instead of the page. The API remains the real check.
- **FR-015**: Parts of the shell this feature has no data for (bot test/live mode, notification count, live-update status, urgent-conversation flag, test-mode card) MUST NOT show sample values in production builds; they are hidden until the features that own them provide data.

**Requests**

- **FR-016**: Every API request MUST carry the current sign-in as a bearer token. Every clinic-scoped request MUST carry the selected clinic id in the `X-Clinic-Id` header. A clinic id MUST NOT be sent in a body or query string.
- **FR-017**: The bearer token MUST only be sent to the FrontBuddy API, never to other origins.

**Route protection**

- **FR-018**: All work-area pages MUST require a sign-in and a selected clinic. Without a sign-in the user goes to the sign-in page; with a sign-in but no selected clinic, to the picker (or the "No clinic access" state).
- **FR-019**: After sign-in the user MUST return to the in-app page they originally requested, if any; otherwise the default work page (booking inbox).

**Errors and states**

- **FR-020**: A 401 from any API call MUST end the sign-in and show the sign-in page with a "session ended" message, remembering the current page to return to.
- **FR-021**: A 403 "user not active" on "who am I" MUST show an "Account not active" state with sign-out.
- **FR-022**: A 409 on "who am I" MUST show "This sign-in can't be linked to an account" with sign-out, revealing nothing else.
- **FR-023**: A 403 "clinic not accessible" on a clinic-scoped call MUST reload "who am I", drop the clinic, notify the user and re-apply FR-007/FR-008, or show "No clinic access" if no clinics remain.
- **FR-024**: The "No access" state from `SystemStates.dc.html`, with the user's role and a link to the default work page, MUST be shown for a page the role can't use (opened by any means, including a direct link) and for any other 403 response. The URL stays on the requested route.
- **FR-025**: Zero clinics MUST show a "No clinic access" state with the signed-in email, an explanation that a clinic owner must invite them, and sign-out.
- **FR-026**: A network failure or server error while loading "who am I" MUST show the "API unavailable" error state from `SystemStates.dc.html` with "Try again", without ending the sign-in.
- **FR-027**: While "who am I" loads, the shell and picker MUST show loading placeholders (skeletons per `SystemStates.dc.html`).

**Design fidelity**

- **FR-027a**: Every screen and state in this feature (sign-in page, clinic picker, sidebar, top bar, and the system states used) MUST match its artboard in `docs/design/source` (`SignIn`, `ClinicPicker`, `Sidebar`, `Topbar`, `SystemStates`) in layout, texts and states, in both light and dark themes. Only two departures are allowed: parts this feature has no data for (listed in Assumptions) are left out, and the developer-only area (FR-002) is added in development builds.

**Language, accessibility, privacy**

- **FR-028**: Every text in this feature MUST exist in Ukrainian and English. The sign-in page MUST offer the interface-language switch from `SignIn.dc.html`, sharing the choice with the top bar switch.
- **FR-029**: The new pages and states MUST meet WCAG AA, including keyboard use and focus moving to the main heading or message when a page or state changes.
- **FR-030**: The app MUST NOT write tokens, emails or names to the browser console or to error reports.

### Key Entities

- **Sign-in session**: the current sign-in (token and its expiry) held by the sign-in boundary. Exists or not; ends on sign-out, expiry or a 401.
- **Current user**: the "who am I" response: id, email, display name, platform role (None/Admin), and the accessible clinics.
- **Clinic membership**: one accessible clinic: clinic id, clinic name, the user's role there (Owner, Administrator, Receptionist, Viewer).
- **Selected clinic**: the membership the user is working in, kept per browser tab; always one of the current user's memberships.
- **Last used clinic**: the most recently selected clinic id, stored per browser together with the internal user id it belongs to. Used only when a tab of that same user has no selected clinic yet (a new sign-in or a new tab).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer with a locally issued token goes from opening the app to seeing their real name, clinic and role in the shell in under 30 seconds, with no sample data on screen.
- **SC-002**: A user with one clinic never sees the clinic picker; a user with several clinics reaches their clinic's work area in at most one click after sign-in.
- **SC-003**: 100% of clinic-scoped requests made by the app carry the selected clinic in the clinic header, and 0 requests carry a clinic id in a body or query string.
- **SC-004**: The production build contains none of the development sign-in texts or code, verified by searching the production output.
- **SC-005**: Every listed error case (expired sign-in, account not active, unlinkable sign-in, no clinics, clinic no longer accessible, role-denied page, API unavailable) shows a dedicated translated state with a working action; none results in a blank page or an unhandled error.
- **SC-006**: After sign-out, 0 work pages are reachable without signing in again, including via Back.
- **SC-006a**: Side-by-side review of each screen and state against its artboard, in light and dark, finds no differences in layout, text or states other than the documented no-data parts and the developer-only area.
- **SC-007**: All screens in this feature are fully usable in both Ukrainian and English and pass automated accessibility checks with no violations.

## Assumptions

- The "who am I" endpoint returns only the user, platform role and clinic id/name/role. The picker's address line, new-request and needs-human counts, and bot test/live badge in `ClinicPicker.dc.html`, and the sidebar's city line, test-mode card and urgent flag, are not shown in this feature; they arrive with the features that own that data. Clinic initials are derived from the clinic name; user initials from the display name.
- "Last used" is remembered per browser for the user who selected it; it is not synced across devices. The internal user id stored with it is an opaque identifier, not personal data shown to anyone.
- Token refresh is not needed in development: when a development token expires, the developer issues a new one.
- The default work page is the booking inbox, matching the current app routes.
- The existing shell (sidebar, top bar, language switch, development preview data) from the app-shell commit is the starting point; its development preview stays development-only.
- The API's development health check currently always errors (see repo `CLAUDE.md`), so API availability is judged from the "who am I" call, not from the health check.
- Dependencies: feature 001 endpoints and contracts (`GET /api/v1/me`, `X-Clinic-Id` rules, the uniform 403 body with codes `Tenant.ClinicNotAccessible` and `User.NotActive`, 409 `User.EmailInUse`), the development seed (one Admin user with two clinics), and the design artboards `SignIn`, `ClinicPicker`, `Sidebar`, `Topbar` and `SystemStates`.
- The API must allow the web app's development origin to call it. If cross-origin access is not yet configured, the plan adds the smallest development-only fix (for example a dev-server proxy); no production backend change is part of this feature.
