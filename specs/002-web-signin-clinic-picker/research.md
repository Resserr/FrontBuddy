# Research: Web App Sign-in and Clinic Selection

Feature: [spec.md](spec.md) · Plan: [plan.md](plan.md) · Date: 2026-12-25

All decisions build on what exists in `src/FrontBuddy.UI` (app shell from commit `a123927`): `ShellStateService` signals, the dev-only `shell-preview.dev.ts` file swapped in by `angular.json` `fileReplacements`, `UiLanguageService` (`fb.uiLang` in `localStorage`), Transloco uk/en files in `public/i18n`, PrimeNG theme with `.fb-dark`, Vitest specs with `getTranslocoTestingModule()`.

## R1. One sign-in boundary, swappable for Entra later

- **Decision**: An abstract class `AuthProvider` in `core/auth/` used as the DI token. Members: `session: Signal<AuthSession | null>`, `signIn(request)`, `signOut()`, `accessToken(): string | null`, `expire()` (called on 401), plus `kind: 'dev-token' | 'unavailable'` for the sign-in page. Everything else (guards, interceptors, `SessionService`, pages) injects `AuthProvider` only. Two implementations now:
  - `DevTokenAuthProvider` (development build): accepts a pasted token; `SessionService` validates it by calling `/api/v1/me`.
  - `UnavailableAuthProvider` (production build): `signIn()` reports `not-available`; `session` is always null.
  Later, `EntraAuthProvider` (MSAL) replaces the production one; nothing else changes.
- **Rationale**: FR-001. An abstract class is a valid DI token and documents the contract in one place. Matches how the backend kept Entra a config-only change (spec 001, SC-004).
- **Alternatives**: `InjectionToken<interface>` (same effect, more boilerplate); adopting `@azure/msal-angular` now with a fake config (adds a dependency with no use yet, Principle VII).

## R2. Keeping the development sign-in out of production builds

- **Decision**: Reuse the existing `fileReplacements` pattern. `core/auth/auth-build.ts` (production) exports `provideAuth()` → `UnavailableAuthProvider` and `DEV_SIGN_IN_PANEL = null`. `auth-build.dev.ts` (development configuration only) exports `provideAuth()` → `DevTokenAuthProvider` and `DEV_SIGN_IN_PANEL = DevSignInPanelComponent`. The sign-in page renders the panel with `NgComponentOutlet` when it is not null. Dev-only files are named `*.dev.ts`, so no production file imports them and the bundler never sees them.
- **Verification (SC-004)**: after `npm run build`, grep `dist/` for the panel's selector and a unique dev translation key prefix (`dev.signIn.`, Transloco scope `dev`); expect zero matches. Dev translation strings live in `public/i18n/dev/{uk,en}.json`, loaded as a Transloco scope only by the dev panel, and the `public/i18n/dev` folder is excluded from production assets (`angular.json` production `assets` with `ignore: ["i18n/dev/**"]`).
- **Rationale**: FR-003 asks for the form, texts *and* code to be absent. `isDevMode()` checks would still ship the code; file replacement removes it at build time and is already used here.
- **Alternatives**: `isDevMode()` branches (code ships); a separate Angular project for dev tools (overkill).

## R3. Where the token, selected clinic and last used clinic live

| Item | Storage | Key | Why |
|---|---|---|---|
| Dev token | `localStorage` | `fb.auth.devToken` | Shared across tabs, survives reloads (FR-004, clarification 5) |
| Selected clinic (per tab) | `sessionStorage` | `fb.clinic.selected` → tenant id | Per tab, survives reload of that tab (clarification 1) |
| Last used clinic | `localStorage` | `fb.clinic.lastUsed` → `{ "userId", "tenantId" }` | Applied only when `userId` matches `/me.id` (clarification 2) |
| UI language | `localStorage` | `fb.uiLang` (existing) | Unchanged |

- Nothing else is written: no name, email, role or clinic name (FR-004). Clinic names and roles always come from the latest `/me` response held in memory.
- Browser note: "Duplicate tab" copies `sessionStorage`, so a duplicated tab starts in the same clinic. Accepted: it is still that user's valid clinic and is re-validated against `/me` (FR-011).
- Reads go through one small `BrowserStorage` wrapper (try/catch, as `UiLanguageService` does) so blocked storage degrades to in-memory only.
- **Token expiry**: the dev provider decodes the JWT payload (base64url, no signature check) only to read `exp`; an already expired stored token is dropped at startup without calling the API. The API stays the real check (401).
- **Entra later**: MSAL can use `localStorage` cache so tabs share sign-in, matching clarification 5. Recorded for that feature.
- **Alternatives**: token in `sessionStorage` (each new tab would need a new sign-in, rejected in clarification 5); cookies (needs backend changes, out of scope).

## R4. Session flow and state machine

- **Decision**: `SessionService` (`core/session/`) owns the "who am I" result and the selected clinic as signals:
  - `status`: `signed-out` | `loading` | `ready` | `no-clinics` | `inactive` | `unlinked` | `unavailable`
  - `user` (`CurrentUser | null`), `memberships`, `selectedClinic` (computed from the selected id and memberships), `role`.
  - `load()`: calls `GET /api/v1/me` once per sign-in (deduplicated with a shared in-flight promise), maps the outcome to `status`, then applies the selection rules (data-model.md, "Selection rules").
  - `selectClinic(tenantId)`: only ids in `memberships` are accepted (FR-011); writes per-tab and last-used storage; resets clinic-scoped state (R8) and navigates to the default page or `returnUrl`.
  - `clinicLost()`: on `Tenant.ClinicNotAccessible`, clears the tab selection, shows a toast, reloads `/me`, re-applies the rules (FR-023).
  - `signOut()`: `AuthProvider.signOut()`, clear tab selection and memory, navigate to `/sign-in` (FR-005). `fb.clinic.lastUsed` stays; it is guarded by `userId`.
- `ShellStateService` keeps its signals (the dev preview writes them). A single `effect` in `SessionService` writes `user`, `clinic` and `role` into `ShellStateService` when the session changes, unless the dev preview is active.
- **Rationale**: one owner for the flow keeps guards and interceptors thin and testable.

## R5. Routes and guards

- **Decision**: functional guards in `core/auth/guards/`:
  - `signedInGuard` (`canActivate`): no session → `/sign-in?returnUrl=…`.
  - `sessionGuard`: awaits `SessionService.load()`, then routes by `status` to the matching state page.
  - `clinicGuard`: no selected clinic → `/clinics?returnUrl=…`.
  - `signedOutGuard` on `/sign-in`: an already signed-in user goes to the default page.
  - `pickerGuard` on `/clinics`: a user with one clinic is sent on to the work area.
- **Role-restricted pages with the URL kept (clarification 3)**: a helper `roleRoutes(path, allowedRoles, loadChildren)` emits two routes for the same path: the real one with `canMatch: [roleGuard(allowedRoles)]`, then a fallback with the same path rendering `NoAccessPageComponent`. The router keeps the URL; no API call is needed. Used for `knowledge`, `settings`, `staff` (Owner, Administrator).
- **API 403 (not clinic access)**: the error interceptor sets `PageAccessService.denied` (a signal); the shell renders the `No access` state in place of the outlet until the next navigation (FR-024).
- **`returnUrl`**: accepted only if it starts with a single `/` and is not `/sign-in` or `/clinics` (open-redirect guard).
- **Rationale**: keeps `app.routes.ts` as lazy `loadChildren` per the UI rules; guards are plain functions that are easy to unit-test.

## R6. HTTP: bearer token, clinic header, error mapping

- **Decision**: three functional interceptors registered with `withInterceptors([...])`:
  1. `authInterceptor`: adds `Authorization: Bearer` only when the URL is a relative `/api/` URL (FR-017).
  2. `clinicInterceptor`: adds `X-Clinic-Id` when a clinic is selected, the URL is `/api/`, and the request does not set the `NO_CLINIC` `HttpContextToken` (set by the `/me` call). Never adds tenant ids to body or query (FR-016).
  3. `apiErrorInterceptor`: 401 → `AuthProvider.expire()` + `/sign-in?reason=expired&returnUrl=…` (FR-020); 403 with `code` `Tenant.ClinicNotAccessible` → `SessionService.clinicLost()`; other 403 on non-`/me` calls → `PageAccessService.deny()`. `/me` errors are mapped by `SessionService` itself (status codes in contracts/api-usage.md).
- ProblemDetails `code` is read defensively (`unknown` → narrow), never logged with any token or email (FR-030).

## R7. Reaching the API in development

- **Decision**: Angular dev-server proxy: `src/FrontBuddy.UI/proxy.conf.json` maps `/api` → `http://localhost:5028`, wired in `angular.json` `serve.options.proxyConfig`. All requests use relative `/api/...` URLs.
- **Rationale**: the API has no CORS policy and this feature must not change the backend. Same-origin requests also keep the token scoped (FR-017).
- **Production**: how the deployed SPA reaches the API (Static Web Apps linked backend, or a base-URL setting) belongs to the CI/CD feature, which is out of scope. Relative URLs work with either.
- **Alternatives**: adding CORS to the API (backend change, out of scope); absolute base URL in `environment.ts` (needs CORS too).

## R8. Clearing clinic data on switch and sign-out

- **Decision**: `SessionService` exposes `clinicChanged` (a signal of the selected tenant id). Feature services that cache clinic data later reset on it. In this feature: after switching, navigate with `onSameUrlNavigation: 'reload'` semantics by routing through `/clinics` → default page, which destroys the routed components. Shell counts in `ShellStateService` (inbox, conversations, urgent, notifications) are reset to their neutral values.
- **Rationale**: FR-010; no feature holds clinic data yet, so a reset hook plus route teardown is enough.

## R9. Shell parts without data

- **Decision**: make `ShellStateService.botMode` and `connection` nullable (default `null`), and `ShellClinic.city` optional. The sidebar hides the test/live card, the top bar hides the bot pill and connection label when null; the sidebar meta line shows only the role when there is no city. The dev preview (`?preview=design`) still sets them, so artboard comparison keeps working.
- Counts are already 0 by default (hidden). The bell stays (no count).
- **Rationale**: FR-015; today a production build would show "Test mode" and "Offline" by default.

## R10. Design fidelity, light and dark

- **Decision**: build each screen from its artboard markup with PrimeNG components and the existing `--fb-*` tokens; no new colours. `SignIn` and `ClinicPicker` artboards exist only in light; their dark look is the token-based dark theme (`.fb-dark`), the same way `Sidebar`/`Topbar` define it.
- **No dark-mode toggle** is part of this feature (no artboard has one). For review, the dev preview gains `?theme=dark`, which adds `.fb-dark` to `<html>`. A user-facing theme switch is a later decision.
- **No-data parts** left out: picker card address, new-request and needs-human counts, bot status badge; sidebar city, test/live card, urgent pulse. Listed in the spec's Assumptions.
- **Copy**: uk texts are taken verbatim from the artboards; en texts are written to match (the `SignInInvite` artboard is en and sets the tone). Ukrainian greeting: the artboard uses the vocative ("Наталіє"), which can't be derived from a display name. Decision: time-of-day greeting with the first name as given (`Добрий ранок, Наталія`). This is the one text departure and is noted in the quickstart review list.
- **Initials**: first letter of the first two words of the name (Unicode-safe, uppercased); one word → first two letters.

## R11. Accessibility checks

- **Decision**: add `axe-core` as a dev dependency and run it in Vitest component specs (jsdom) for the sign-in page, picker, state pages and the shell, failing on any violation. Focus: on each route change into these pages, focus moves to the page's `h1` (FR-029).
- **Measured need (Principle VII)**: SC-007 and the UI rule "It MUST pass all AXE checks" need an automated check; `axe-core` is test-only and never ships.
- **Limits**: jsdom can't compute colour contrast; contrast is checked manually in both themes (quickstart step 9).

## R12. Texts

- New keys under `auth.*` (sign-in page, unavailable message, session-ended notice), `clinics.*` (picker), `states.*` (no clinics, account not active, unlinked, API unavailable, no access, clinic lost toast), `shell.clinic.switch` (exists), `shell.topbar.signOut` (exists, now enabled). Dev-only keys under the `dev` scope (R2).
- Role labels reuse `roles.*`.
