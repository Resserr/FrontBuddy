---

description: "Task list for Web App Sign-in and Clinic Selection"
---

# Tasks: Web App Sign-in and Clinic Selection

**Input**: Design documents from `specs/002-web-signin-clinic-picker/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Requested. `src/FrontBuddy.UI/CLAUDE.md` requires tests for new services and components with logic, and SC-007 requires axe checks. Each task that creates logic also creates its `*.spec.ts` next to the file (Vitest, `getTranslocoTestingModule()` from `@testing/transloco-testing`, `HttpTestingController` for HTTP, `expectNoAxeViolations` from `@testing/axe` for screens).

**Organization**: Tasks are grouped by user story (US1–US5 from spec.md). All paths are relative to `src/FrontBuddy.UI/` unless they start with `specs/` or `docs/`. Follow `src/FrontBuddy.UI/CLAUDE.md`: standalone components (no `standalone: true`), `inject()`, `@Service()` for root singletons, signals and `computed()`, native control flow, `input()`/`output()`, PrimeNG components, Tailwind for layout only, `--fb-*` tokens (no hex), Lucide icons, Transloco keys for every text, path aliases `@core/`, `@shared/`, `@testing/`. Match markup and copy to the named artboard in `docs/design/source/` (uk copy verbatim; write en to match).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1–US5 from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dev proxy, test helpers, translation scaffolding

- [X] T001 Create `proxy.conf.json` mapping `/api` → `http://localhost:5028` (`"secure": false`, `"changeOrigin": true`) and set `projects.FrontBuddy.UI.architect.serve.options.proxyConfig` to `proxy.conf.json` in `angular.json` (research R7)
- [X] T002 [P] Add `axe-core` as a devDependency (`npm install -D axe-core`) and create `src/testing/axe.ts` exporting `async function expectNoAxeViolations(element: Element): Promise<void>` that runs `axe.run(element, { rules: { 'color-contrast': { enabled: false } } })` (jsdom cannot compute contrast, research R11) and fails with the list of violation ids and target selectors
- [X] T003 [P] Create `public/i18n/dev/uk.json` and `public/i18n/dev/en.json` (Transloco scope `dev`, keys under `signIn`: `title` "Development only"/"Лише для розробки", `hint` (shows the `dotnet user-jwts create --project src/FrontBuddy.Api --name dev-admin --claim email=admin@frontbuddy.dev --claim "name=Dev Admin" --output token` command), `tokenLabel`, `submit`, `errors.malformed`, `errors.rejected` "Token not accepted", `errors.unavailable`); in `angular.json` add a `production` configuration `assets` entry identical to the base one plus `"ignore": ["i18n/dev/**"]` (research R2)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Sign-in boundary contract, storage, models, `SessionService`, interceptors, guards and shell neutral state that every story uses

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 [P] Create `src/app/core/storage/browser-storage.ts`: `@Service() BrowserStorage` with `local` and `session` facades exposing `get(key)`, `set(key, value)`, `remove(key)` that wrap `localStorage`/`sessionStorage` from `DOCUMENT.defaultView` in try/catch and fall back to an in-memory map when storage is blocked; spec `browser-storage.spec.ts`
- [X] T005 [P] Create `src/app/core/auth/auth-session.model.ts` (`AuthSession { accessToken: string; expiresAt: number | null }`, `expiresAt` = epoch ms from JWT `exp`, null if absent) and `src/app/core/auth/auth-provider.ts` with `AuthProviderKind`, `SignInRequest`, `SignInResult` and the abstract class `AuthProvider` exactly as in `specs/002-web-signin-clinic-picker/contracts/auth-provider.md`
- [X] T006 [P] Create `src/app/core/session/current-user.model.ts`: `MeResponse` (raw API shape from `specs/001-identity-tenant-foundation/contracts/get-me.md`), `CurrentUser { id; email; displayName; isPlatformAdmin; memberships: ClinicMembership[] }`, `ClinicMembership { tenantId; name; role: MembershipRole }` (reuse `MembershipRole` from `@core/shell/shell-state.model`), and `mapMeResponse(raw: unknown): CurrentUser | null` that validates the shape, sets `isPlatformAdmin = platformRole === 'Admin'`, lower-cases roles, keeps API order, and drops memberships with unknown roles (fails closed); spec `current-user.model.spec.ts`
- [X] T007 [P] Create `src/app/core/session/initials.ts`: `initials(name)` = first letter of the first two words, Unicode-safe (`Array.from`), upper-cased; one word → its first two letters; and `firstName(displayName)` = first word; spec `initials.spec.ts` (cases: "Dev Admin"→"DA", "Стоматологія Посмішка"→"СП", "Ліра"→"ЛІ", extra spaces)
- [X] T008 [P] Create `src/app/core/http/problem-details.ts`: `readProblemCode(error: HttpErrorResponse): string | null` that treats `error.error` as `unknown` and returns a string `code` property only; and `src/app/core/http/http-context.ts` exporting `NO_CLINIC = new HttpContextToken<boolean>(() => false)`; spec `problem-details.spec.ts`
- [X] T009 [P] Create `src/app/core/auth/return-url.ts`: `safeReturnUrl(value: string | null): string | null` accepting only paths that start with exactly one `/` (not `//`, no scheme) and are not `/sign-in`, `/clinics` or under `/account/` (research R5); spec `return-url.spec.ts`
- [X] T010 [P] Update shell state for missing data (research R9, data-model "Shell state changes"): in `src/app/core/shell/shell-state.model.ts` make `ShellClinic.city` optional; in `src/app/core/shell/shell-state.service.ts` make `botMode: signal<BotMode | null>(null)`, `connection: signal<ConnectionState | null>(null)`, add `previewActive = signal(false)` and `resetClinicScoped()` (counts 0, `hasUrgent` false, `botMode`/`connection`/`testAccountCount` null, `goLiveReady` false); in `src/app/core/shell/preview/shell-preview.dev.ts` set `previewActive` true; update `sidebar.component.html` to hide the test/live card when `botMode()` is null and show only the role in the clinic meta line when `city` is absent; update `topbar.component.html` to hide the bot pill and connection label when null; update `shell-preview.dev.spec.ts`, `sidebar.component.spec.ts`, `topbar.component.spec.ts` for the new defaults
- [X] T011 Create `src/app/core/auth/unavailable-auth-provider.ts` (`kind: 'unavailable'`, `session` always null, every `signIn` → `{ ok: false, reason: 'not-available' }`, `signOut`/`expire` no-ops, `accessToken()` null) and `src/app/core/auth/auth-build.ts` exporting `provideAuth(): Provider[]` (`{ provide: AuthProvider, useClass: UnavailableAuthProvider }`) and `DEV_SIGN_IN_PANEL: Type<unknown> | null = null`; no dev imports; spec `unavailable-auth-provider.spec.ts`
- [X] T012 Create `src/app/core/session/me-api.service.ts`: `@Service() MeApi.get(): Promise<HttpResponse>`-style call `GET /api/v1/me` with `context: new HttpContext().set(NO_CLINIC, true)` returning a discriminated result `{ kind: 'ok', user } | { kind: 'unauthenticated' } | { kind: 'inactive' } | { kind: 'unlinked' } | { kind: 'unavailable' }` mapped per the `/me` table in `specs/002-web-signin-clinic-picker/contracts/api-usage.md` (200 + `mapMeResponse` null → `unavailable`; 403 `User.NotActive` → `inactive`; 409 `User.EmailInUse` → `unlinked`; 401 → `unauthenticated`; network/0/5xx/other → `unavailable`); spec `me-api.service.spec.ts`
- [X] T013 Create `src/app/core/session/clinic-selection.store.ts` using `BrowserStorage`: `tabClinicId()`/`setTabClinic(id)`/`clearTab()` on `sessionStorage['fb.clinic.selected']`; `lastUsedFor(userId): string | null` and `setLastUsed(userId, tenantId)` on `localStorage['fb.clinic.lastUsed']` = JSON `{ "userId": "<Guid>", "tenantId": "<Guid>" }`, returning null when `userId` differs, and removing the key on invalid JSON or shape; never removed on sign-out; spec `clinic-selection.store.spec.ts` (other user's last used ignored, invalid JSON removed, tab key independent of last used)
- [X] T014 Create `src/app/core/session/session.service.ts` (`@Service()`), per research R4 and data-model: signals `status` (`'signed-out' | 'loading' | 'ready' | 'no-clinics' | 'inactive' | 'unlinked' | 'unavailable'`), `user`, `memberships`, `selectedClinicId`, computed `selectedClinic`, `role`, `hasMultipleClinics`; `load(): Promise<SessionStatus>` deduplicated with a shared in-flight promise, returns `signed-out` without a session, calls `AuthProvider.expire()` on `unauthenticated`; after `ok`, apply the five "Selection rules" from `data-model.md` in order (0 → `no-clinics`; valid tab id kept; exactly 1 → select; `lastUsedFor(user.id)` in list → select; else no selection); `selectClinic(tenantId)` throws for ids not in `memberships` (FR-011), writes tab + last used, calls `ShellStateService.resetClinicScoped()`; an `effect` writes `user` (name, initials, isPlatformAdmin), `clinic` (name, initials) and `role` into `ShellStateService` unless `previewActive()`; spec `session.service.spec.ts` covering every `/me` outcome, all five selection branches, dedupe, and the preview guard
- [X] T015 [P] Create `src/app/core/http/auth.interceptor.ts` (adds `Authorization: Bearer <AuthProvider.accessToken()>` only when the URL starts with `/api/`, FR-017) and `src/app/core/http/clinic.interceptor.ts` (adds `X-Clinic-Id: <selectedClinicId>` only for `/api/` URLs when a clinic is selected and `NO_CLINIC` is not set; never touches body or query, FR-016); spec `interceptors.spec.ts` (absolute and other-origin URLs get no headers; `/api/v1/me` gets no `X-Clinic-Id`)
- [X] T016 Create guards in `src/app/core/auth/guards/`: `signed-in.guard.ts` (no `AuthProvider.session()` → `/sign-in?returnUrl=<safe current url>`), `session.guard.ts` (awaits `SessionService.load()`; `signed-out` → `/sign-in`; `no-clinics`/`inactive`/`unlinked`/`unavailable` → `/account/<status>` with `returnUrl`; `ready` → true), `clinic.guard.ts` (no selected clinic → `/clinics?returnUrl=…`); spec `guards.spec.ts` with `RouterTestingHarness`
- [X] T017 Wire the app: in `src/app/app.config.ts` add `...provideAuth()` from `@core/auth/auth-build`, `provideHttpClient(withFetch(), withInterceptors([authInterceptor, clinicInterceptor]))`, and `MessageService` for toasts; create `src/app/features/auth/auth.routes.ts` (empty `Routes` for now); in `src/app/app.routes.ts` add `canActivate: [signedInGuard, sessionGuard, clinicGuard]` to the shell route and a lazy `loadChildren: () => import('./features/auth/auth.routes')` at path `''` before the shell; update `src/app/app.spec.ts` to provide a fake `AuthProvider` with a session and stub `MeApi` so the existing redirect tests still pass, and add a test that a signed-out visit to `/conversations` lands on `/sign-in?returnUrl=%2Fconversations`

**Checkpoint**: Foundation ready. Build passes; signed-out users are redirected to `/sign-in` (empty page until US1).

---

## Phase 3: User Story 1 - Developer signs in and lands in their clinic (Priority: P1) 🎯 MVP

**Goal**: A developer pastes a locally issued token, the app loads `/me`, one-clinic users go straight to the work area, and the shell shows the real user, clinic and role.

**Independent Test**: With API + UI running, open `/conversations`, paste a token on the sign-in page, and land back on `/conversations` with real name, clinic and role in the shell; `/api/v1/me` carries `Authorization` and no `X-Clinic-Id` (quickstart steps 1–3).

- [X] T018 [P] [US1] Create `src/app/core/auth/dev/dev-token-auth-provider.dev.ts`: `kind: 'dev-token'`; `signIn({kind:'dev-token', token})` trims, rejects empty or not three base64url segments with `{ ok:false, reason:'malformed' }`, decodes the payload (no signature check) to set `expiresAt` from `exp`, stores the token in `localStorage['fb.auth.devToken']` via `BrowserStorage`, sets `session`; `{kind:'redirect'}` → `not-available`; on construction restores a stored token and drops it if `expiresAt` has passed; `signOut()`/`expire()` remove the key and set `session` null; listens to the window `storage` event for `fb.auth.devToken` to mirror other tabs; spec `dev-token-auth-provider.dev.spec.ts`
- [X] T019 [US1] Create `src/app/core/auth/dev/dev-sign-in-panel.component.dev.ts` (selector `app-dev-sign-in-panel`, `provideTranslocoScope('dev')`): a small, clearly marked "Development only" panel (PrimeNG `p-message` severity `secondary` header, `textarea pTextarea` for the token with a visible label, submit `p-button`, the `dev.signIn.hint` command in a monospace block) that calls `AuthProvider.signIn`, then `SessionService.load()`; on `malformed` shows `dev.signIn.errors.malformed`; when `load()` returns `signed-out` shows `dev.signIn.errors.rejected`; on success navigates to `safeReturnUrl(returnUrl)` or `/`; error text is announced (`role="alert"`); spec `dev-sign-in-panel.component.dev.spec.ts` incl. axe
- [X] T020 [US1] Create `src/app/core/auth/auth-build.dev.ts` exporting `provideAuth()` → `DevTokenAuthProvider` and `DEV_SIGN_IN_PANEL = DevSignInPanelComponent`; add `{ "replace": "src/app/core/auth/auth-build.ts", "with": "src/app/core/auth/auth-build.dev.ts" }` to `build.configurations.development.fileReplacements` in `angular.json`
- [X] T021 [US1] Create `src/app/core/auth/guards/signed-out.guard.ts` (session present → `safeReturnUrl` or `/`) with a test in `guards.spec.ts`
- [X] T022 [US1] Create `src/app/features/auth/pages/sign-in-page.component.{ts,html,css}` matching `docs/design/source/SignIn.dc.html`: left brand panel (logo, chat preview sample bubbles and notification card as static illustration, tagline), right column with the `Українська`/`English` switch bound to `UiLanguageService`, `h1` "Вхід до FrontBuddy", subtitle, "Sign in with Microsoft" button (calls `AuthProvider.signIn({kind:'redirect'})`; on `not-available` shows a translated inline `p-message` "Sign-in is not available yet"), the no-passwords note, footer (© 2026 FrontBuddy, privacy, support); below the card, `<ng-container *ngComponentOutlet="devPanel" />` when `DEV_SIGN_IN_PANEL` (from `@core/auth/auth-build`) is not null; when `?reason=expired` shows a `p-message` "Your session has ended, please sign in again"; focus moves to the `h1` on entry; add `auth.*` keys to `public/i18n/uk.json` and `public/i18n/en.json`; spec `sign-in-page.component.spec.ts` (Microsoft button message, expired notice, no dev panel when the token is null) incl. axe
- [X] T023 [US1] Add the `sign-in` route to `src/app/features/auth/auth.routes.ts` (`canActivate: [signedOutGuard]`, `title: 'auth.title'`, lazy `loadComponent`)
- [X] T024 [US1] Show real data in the shell: in `src/app/core/layout/sidebar/sidebar.component.html` and `src/app/core/layout/topbar/topbar.component.html` keep reading `ShellStateService` (fed by `SessionService`, T014), showing clinic name + initials + role in the sidebar and display name + initials + role label (or `roles.platform`) in the top bar; add a shell integration spec `src/app/core/layout/shell/shell.component.spec.ts` with a fake `SessionService` state for a one-clinic Owner asserting the texts and that no sample data, bot card, bot pill or connection label render

**Checkpoint**: US1 complete. A one-clinic user signs in and sees the real shell. (Multi-clinic users have no picker yet; until US2 they land on `/clinics`, which 404s back to `/`.)

---

## Phase 4: User Story 2 - Staff member with several clinics picks and switches clinic (Priority: P1)

**Goal**: Picker per `ClinicPicker.dc.html`, last-used auto-selection for new sign-ins and new tabs, per-tab clinic, switching from the sidebar.

**Independent Test**: Sign in as dev-admin (two clinics), pick one, switch to the other from the sidebar; a second tab keeps its own clinic (quickstart steps 2 and 4).

- [X] T025 [P] [US2] Create `src/app/features/auth/components/clinic-card.component.ts` (inputs: `membership: ClinicMembership`, `lastUsed: boolean`; output `open`): initials avatar, clinic name, role tag from `roles.*`, "Last used" tag when `lastUsed`, "Open" button; no address, counts or bot badge (no data, spec Assumptions); spec `clinic-card.component.spec.ts`
- [X] T026 [US2] Create `src/app/features/auth/pages/clinic-picker-page.component.{ts,html,css}` matching `docs/design/source/ClinicPicker.dc.html`: top bar with logo and the user (initials, display name, email, "Sign out" button → `SessionService.signOut()` from T030, disabled until then), `h1` greeting by local time of day (`clinics.greeting.morning|day|evening` before 12:00 / 18:00 / after) with `firstName` in nominative (research R10), subtitle with the clinic count, one `app-clinic-card` per membership in API order with `lastUsed` = `ClinicSelectionStore.lastUsedFor(user.id) === tenantId`, the "Don't see your clinic?" note with the email; `open` → `SessionService.selectClinic()` then navigate to `safeReturnUrl(returnUrl)` or `/`; focus `h1` on entry; add `clinics.*` keys to `public/i18n/uk.json` and `en.json`; spec `clinic-picker-page.component.spec.ts` incl. axe
- [X] T027 [US2] Create `src/app/core/auth/guards/picker.guard.ts` (status `ready` with one membership → select it and go to `/`; other non-`ready` statuses → `/account/<status>`) and add the `clinics` route to `src/app/features/auth/auth.routes.ts` (`canActivate: [signedInGuard, sessionGuard, pickerGuard]`, `title: 'clinics.title'`); tests in `guards.spec.ts`
- [X] T028 [US2] Make the sidebar clinic block switch clinics in `src/app/core/layout/sidebar/sidebar.component.{ts,html}`: when `SessionService.hasMultipleClinics()` render it as a link to `/clinics` (keeps the `shell.clinic.switch` sr-only text and chevron); with one clinic render it as static text without chevron or action (US2 scenario 5); update `sidebar.component.spec.ts`
- [X] T029 [US2] Add `SessionService` tests in `src/app/core/session/session.service.spec.ts` for multi-tab behaviour: a tab with a valid `fb.clinic.selected` keeps it even when last used differs; a new tab (empty `sessionStorage`) with a valid last used for the same user selects it; switching updates last used and calls `resetClinicScoped()`

**Checkpoint**: US1 + US2 complete: the full sign-in and clinic selection flow works for the seeded dev user.

---

## Phase 5: User Story 3 - Staff member signs out (Priority: P2)

**Goal**: Sign out from the top bar and the picker; the work area is unreachable afterwards.

**Independent Test**: Sign out from the account menu, press Back and open a work URL: both end on sign-in; another user signing in is not given the previous user's clinic (quickstart step 6).

- [X] T030 [US3] Add `signOut()` to `src/app/core/session/session.service.ts`: `await AuthProvider.signOut()`, `ClinicSelectionStore.clearTab()`, clear `user`/`memberships`/`selectedClinicId`, `ShellStateService.resetClinicScoped()` and clear `user`/`clinic`/`role`, set `status` `signed-out`, `router.navigateByUrl('/sign-in', { replaceUrl: true })`; keep `fb.clinic.lastUsed`; tests in `session.service.spec.ts` (last used kept but not applied to a different user id)
- [X] T031 [US3] Enable sign-out in `src/app/core/layout/topbar/topbar.component.ts` (account menu item `shell.topbar.signOut` → `SessionService.signOut()`, no longer `disabled`) and enable the picker's "Sign out" button in `clinic-picker-page.component.ts`; update `topbar.component.spec.ts`
- [X] T032 [US3] Add a routing test in `src/app/app.spec.ts`: after `signOut()`, navigating to `/bookings` and `history.back()`-equivalent navigation both resolve to `/sign-in`

**Checkpoint**: US3 complete.

---

## Phase 6: User Story 4 - The app explains what went wrong instead of breaking (Priority: P2)

**Goal**: Dedicated states for 401, 403 (user not active, clinic lost, role), 409, no clinics, API unavailable, plus loading placeholders.

**Independent Test**: Simulate each response in specs and walk quickstart step 7; every case shows its state with a working action, none blank.

- [X] T033 [P] [US4] Create `src/app/shared/components/no-access-state.component.ts` matching the "Немає доступу" card in `docs/design/source/SystemStates.dc.html` (lock icon, `h1` title, text with the role label, link button to the default page); inputs `roleLabel: string`, `homeLink: string`; no service injection (shared rule); add `states.noAccess.*` keys; spec incl. axe
- [X] T034 [US4] Create `src/app/core/auth/role-routes.ts`: `roleGuard(allowed: MembershipRole[])` (`CanMatchFn` reading `SessionService.role()`) and `roleRoutes(path, allowed, loadChildren): Routes` returning `[{ path, canMatch: [roleGuard(allowed)], loadChildren }, { path, loadComponent: NoAccessPageComponent }]` where a small `src/app/core/auth/no-access-page.component.ts` renders `app-no-access-state` with the translated role and `/` (URL unchanged, clarification 3); use it in `src/app/app.routes.ts` for `knowledge`, `settings`, `staff` with `['owner', 'administrator']`; hide the Setup section in `sidebar.component.html` for other roles; tests `role-routes.spec.ts` (Receptionist opening `/settings/telegram` sees No access at the same URL)
- [X] T035 [US4] Create `src/app/core/session/page-access.service.ts` (`@Service()`, `denied` signal, `deny()`, cleared on `NavigationStart`) and render `app-no-access-state` instead of `<router-outlet />` in `src/app/core/layout/shell/shell.component.ts` while `denied()`; add `<p-toast position="bottom-right" />` to the shell; spec `page-access.service.spec.ts`
- [X] T036 [US4] Add `clinicLost()` to `src/app/core/session/session.service.ts`: remember the lost clinic name, `clearTab()`, show a toast `states.clinicLost` with the clinic name via `MessageService`, `load()` again, then navigate per status (`ready` with selection → `/`, without → `/clinics`, else `/account/<status>`); tests in `session.service.spec.ts`
- [X] T037 [US4] Create `src/app/core/http/api-error.interceptor.ts` per the "Any other `/api/` call" table in `specs/002-web-signin-clinic-picker/contracts/api-usage.md`: skip requests with `NO_CLINIC` (the `/me` call is mapped by `MeApi`); 401 → `AuthProvider.expire()` + navigate to `/sign-in?reason=expired&returnUrl=<safe current url>`; 403 `Tenant.ClinicNotAccessible` → `SessionService.clinicLost()`; other 403 → `PageAccessService.deny()`; 400 `Tenant.ClinicHeaderInvalid` → generic error toast; always rethrow; register it last in `withInterceptors` in `src/app/app.config.ts`; spec `api-error.interceptor.spec.ts`
- [X] T038 [US4] Make `SessionService.load()` send a stored-session 401 on `/me` to `/sign-in?reason=expired&returnUrl=…` (the dev panel path keeps its own "Token not accepted" message, contracts/api-usage.md) and add `retry()` for the unavailable state; tests in `session.service.spec.ts`
- [X] T039 [US4] Create `src/app/features/auth/pages/account-state-page.component.ts` driven by route data `state: 'no-clinics' | 'inactive' | 'unlinked' | 'unavailable'`, matching the empty-state and error-card styles in `docs/design/source/SystemStates.dc.html`: no-clinics shows the signed-in email and "ask a clinic owner to invite this address"; inactive and unlinked show their message (unlinked: "This sign-in can't be linked to an account", no details); unavailable shows the error card with "Try again" (`SessionService.retry()`, then navigate per status to `safeReturnUrl` or `/`) and a time code line; all show "Sign out"; a user whose status is `ready` is sent to `/`; focus `h1`; add `states.*` keys; add the four `account/*` routes to `src/app/features/auth/auth.routes.ts` with `signedInGuard`; spec incl. axe
- [X] T040 [US4] Add loading placeholders (FR-027): while `SessionService.status()` is `loading`, render PrimeNG `p-skeleton` blocks in place of the sidebar clinic block and top bar account button (`sidebar.component.html`, `topbar.component.html`) and in place of the cards on the picker (`clinic-picker-page.component.html`), matching the skeleton section of `SystemStates.dc.html`; tests in the existing specs

**Checkpoint**: All error, empty and loading states work.

---

## Phase 7: User Story 5 - Sign-in works in the user's language (Priority: P3)

**Goal**: Every new text exists in uk and en; the language choice is shared between the sign-in page and the top bar.

**Independent Test**: Switch to English on the sign-in page, sign in, check picker, shell and one state in English; switch back in the top bar (quickstart step 8).

- [X] T041 [P] [US5] Create `src/app/core/i18n/translations.spec.ts` that imports `public/i18n/uk.json`, `en.json`, `dev/uk.json`, `dev/en.json` and asserts identical nested key sets per pair and no empty strings
- [X] T042 [US5] Add English rendering cases to `sign-in-page.component.spec.ts`, `clinic-picker-page.component.spec.ts` and `account-state-page.component.spec.ts` (set `en` as active language) and a test that the sign-in page switch calls `UiLanguageService.setLang` so the top bar shows the same language after sign-in; verify role labels come only from `roles.*`

**Checkpoint**: All user stories complete.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T043 [P] Add `theme=dark` to the dev preview in `src/app/core/shell/preview/shell-preview.dev.ts` (adds `fb-dark` to `document.documentElement`, research R10), usable on any route including `/sign-in` and `/clinics`; extend `shell-preview.dev.spec.ts`
- [X] T044 [P] Document the dev sign-in in `src/FrontBuddy.UI/CLAUDE.md` (Commands: `npm start` proxies `/api` to the API; sign in by pasting a `dotnet user-jwts` token in the "Development only" panel; `?preview=design&theme=dark` for design review) and add a one-line pointer in the root `CLAUDE.md` web app bullet
- [X] T045 Run `npm run build` in `src/FrontBuddy.UI` and verify SC-004: `grep -rl -e "dev.signIn." -e "app-dev-sign-in-panel" dist/` returns nothing and `dist/FrontBuddy.UI/browser/i18n/dev` does not exist; check the initial bundle stays under the 900 kB warning budget
- [X] T046 Run `npm test -- --watch=false` and `npx prettier --check src` in `src/FrontBuddy.UI`; fix failures
- [ ] T047 *(Partly done 2026-12-26: `/api/v1/me` checked through the dev proxy with real `user-jwts` tokens for dev-admin (two clinics, Admin) and dev-nobody (no clinics), plus a rejected token → 401. Browser walkthrough, side-by-side design review in light/dark and storage audit still to do by hand.)* Walk `specs/002-web-signin-clinic-picker/quickstart.md` steps 1–10 against the running API, including the side-by-side design review in light and dark (SC-006a) and the storage audit (FR-004); record any differences beyond the documented ones (no-data parts, dev panel, nominative greeting) and fix them

---

## Implementation notes (2026-12-26)

- Analysis I1/I2 fixed in code: `roleGuard` and `clinicGuard` await `SessionService.load()`; auth pages are mounted at `sign-in`, `clinics`, `account` (an empty-path lazy parent matched `/`). `accountStateGuard` added for reloads of `/account/*` (analysis U1).
- Guard specs live mostly in `src/app/app.spec.ts` (routing integration) plus `core/auth/guards/guards.spec.ts`; role-route behaviour is covered there instead of a separate `role-routes.spec.ts`.
- The shell is now lazy-loaded (`loadComponent`) to keep the production initial bundle under the 900 kB budget (705.65 kB).
- Unit tests build with the development configuration, so specs see the dev sign-in panel; its absence from production is verified on `dist/` (T045).

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none
- **Foundational (Phase 2)**: after Setup; blocks all stories
- **US1 (Phase 3)**: after Foundational. MVP
- **US2 (Phase 4)**: after Foundational; uses US1's sign-in page to be exercised end to end, but its code (picker, guard, sidebar switch) does not depend on US1 files
- **US3 (Phase 5)**: after Foundational; T031 touches the picker from T026, so run after US2 or skip the picker button part until then
- **US4 (Phase 6)**: after Foundational; T040 touches the picker (T026)
- **US5 (Phase 7)**: after the stories whose screens it checks (US1, US2, US4)
- **Polish (Phase 8)**: after all stories

### Within phases

- T005 before T011, T018; T006–T009 before T012–T016; T012 + T013 before T014; T014 before T015–T017
- T018 + T019 before T020; T021 before T023; T022 before T023
- T033 before T034, T035; T035 before T037; T036 before T037

### Parallel Opportunities

- Setup: T002, T003 in parallel after T001 (all different files; T001 and T003 both edit `angular.json`, so do T001 then T003)
- Foundational: T004–T010 all in parallel; T015 in parallel with T016
- US1: T018 in parallel with T021 and T022
- US2: T025 in parallel with T027
- US4: T033 in parallel with T036
- Polish: T043, T044 in parallel

## Parallel Example: Phase 2

```text
Task: "T004 BrowserStorage in src/app/core/storage/browser-storage.ts"
Task: "T005 AuthProvider contract in src/app/core/auth/auth-provider.ts"
Task: "T006 CurrentUser model + mapMeResponse in src/app/core/session/current-user.model.ts"
Task: "T007 initials/firstName in src/app/core/session/initials.ts"
Task: "T008 readProblemCode + NO_CLINIC in src/app/core/http/"
Task: "T009 safeReturnUrl in src/app/core/auth/return-url.ts"
Task: "T010 Shell state nullable fields in src/app/core/shell/"
```

## Implementation Strategy

### MVP first

1. Phase 1 + Phase 2
2. Phase 3 (US1): sign in with a dev token, shell shows real data
3. Stop and validate with quickstart steps 1–3 (a one-clinic user, or the dev-admin after US2)

### Incremental delivery

1. + US2: picker and switching (needed for the seeded two-clinic dev user)
2. + US3: sign out
3. + US4: error, empty and loading states
4. + US5: language parity checks
5. Polish: dark preview, docs, SC-004 bundle check, full quickstart and design review

## Phase 9: Convergence

- [ ] T048 Move `<p-toast position="bottom-right" />` from `src/app/core/layout/shell/shell.component.ts` to the root `src/app/app.ts` template so the "clinic lost" notice shows on `/clinics` and `/account/*` too, and add an `app.spec.ts` case where `clinicLost()` lands on the picker and the toast text is rendered per FR-023 (partial)
- [ ] T049 Resolve the picker greeting departure: either amend FR-027a in `spec.md` to allow the nominative first name, or change `clinics.greeting.*` in `public/i18n/{uk,en}.json` and `clinic-picker-page.component.ts` to a heading that needs no name inflection per FR-027a (contradicts)
- [ ] T050 Make `clinics.subtitle` grammatical for every clinic count in Ukrainian (plural forms, e.g. a `count`-based key choice in `clinic-picker-page.component.ts`, or count-free wording) in `public/i18n/uk.json` and `en.json` per FR-028 (partial)
- [ ] T051 Expose the full text of truncated names on keyboard focus as well as hover (sidebar clinic name, top bar user name, clinic card name, account header name and email) in `sidebar.component.html`, `topbar.component.html`, `clinic-card.component.ts`, `account-header.component.ts` per Edge case "long names" and FR-029 (partial)
- [ ] T052 Replace the `href="#"` privacy and support links in `src/app/features/auth/pages/sign-in-page.component.html` with real destinations, or render them as plain text until those pages exist, per FR-027a and FR-029 (partial)
- [ ] T053 Align unknown-role handling: keep `mapMeResponse` in `src/app/core/session/current-user.model.ts` dropping unknown roles silently and correct the "console warning" sentence in `specs/002-web-signin-clinic-picker/data-model.md`, per plan: data-model.md and FR-030 (contradicts)
