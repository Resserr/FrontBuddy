# Implementation Plan: Web App Sign-in and Clinic Selection

**Branch**: `002-web-signin-clinic-picker` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-web-signin-clinic-picker/spec.md`

## Summary

Add sign-in, clinic selection and session handling to the Angular staff app, using the existing `GET /api/v1/me` and `X-Clinic-Id` rules from feature 001, with no backend changes. A single `AuthProvider` boundary hides how sign-in works: in development builds it accepts a pasted `dotnet user-jwts` token from a small developer-only panel; in production builds it is a stub that says sign-in is not available yet, ready to be replaced by Entra External ID. Dev code is swapped in with `angular.json` `fileReplacements`, so it never reaches the production bundle. A `SessionService` loads `/me`, applies the selection rules (per-tab selected clinic in `sessionStorage`, user-guarded "last used" in `localStorage`), feeds the real user, clinic and role into the existing shell, and maps 401/403/409/unavailable to dedicated screens. Interceptors add the bearer token and clinic header to `/api/` calls only. Guards protect routes; role-restricted pages show "No access" on the same URL.

## Technical Context

**Language/Version**: TypeScript ~6.0, Angular 22 (standalone, signals, zoneless defaults)

**Primary Dependencies**: Angular Router and HttpClient, PrimeNG 22 (button, card, tag, toast, menu, skeleton, message, password/textarea), Transloco 8, Lucide, Tailwind 4 (layout only). New dev dependency: `axe-core` (tests only, research R11). No new runtime dependencies.

**Storage**: Browser only: `localStorage` (`fb.auth.devToken`, `fb.clinic.lastUsed`, existing `fb.uiLang`), `sessionStorage` (`fb.clinic.selected`). See [data-model.md](data-model.md).

**Testing**: Vitest via `@angular/build:unit-test` (jsdom), `HttpTestingController`, `getTranslocoTestingModule()`, `axe-core` in component specs

**Target Platform**: Evergreen desktop browsers (shell is desktop-only for now)

**Project Type**: Web application, frontend only (`src/FrontBuddy.UI`), consuming the existing ASP.NET Core API

**Performance Goals**: Sign-in to shell under 30 s for a developer (SC-001); one `/me` call per load; picker skipped for one-clinic users

**Constraints**: No backend changes; dev sign-in absent from production output (SC-004); only the listed keys in browser storage (FR-004); token sent only to same-origin `/api/` (FR-017); WCAG AA + axe clean; tokens/designs only, no new colours; uk/en for every text; production initial bundle budget 900 kB warning

**Scale/Scope**: 1 lazy feature (`auth`: sign-in, picker, 4 account states), ~6 core services/guards/interceptors, shell updates, ~60 translation keys per language

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* Constitution v1.1.0.

| Principle | Status | How this plan complies |
|---|---|---|
| I. Tenant Isolation | PASS | The app only names a clinic via `X-Clinic-Id`, and only an id from the caller's own `/me` memberships (FR-011). Never in body or query (FR-016). The server still verifies every request (feature 001). Per-tab selection prevents one tab's clinic leaking into another tab's requests; switching clears clinic-scoped state (R8) |
| II. Patient Safety | N/A | No bot behaviour |
| III. Data Minimisation | PASS | No patient data. Browser keeps only token, clinic ids, internal user id and UI language (R3); names and emails live in memory only; nothing logged (FR-030) |
| IV. Grounded Answers | N/A | |
| V. Channel-Agnostic Brain | N/A | |
| VI. Clean Architecture + CQRS | PASS (by analogy) | UI follows `src/FrontBuddy.UI/CLAUDE.md` structure: `core/` for auth, session, guards, interceptors; one lazy `features/auth`; presentational `shared/` No-access state; API calls in services, not components. The UI duplicates no business rules: role gating is display only, the API remains the check |
| VII. Simplicity and Cost | PASS | No Azure services, no backend change, no runtime dependency. One dev-only dependency (`axe-core`), justified by SC-007 and the UI rule "MUST pass all AXE checks" (R11). Dev-server proxy instead of CORS (R7). MSAL deferred until Entra is wired |
| VIII. Language per Clinic | PASS | Staff UI texts in uk and en via Transloco; nothing hardcoded; default language unchanged (`UiLanguageService`) |

Quality gates (UI): `npm run build` clean, `npm test -- --watch=false` green with tests for new services, guards, interceptors and components, `npx prettier --check src` clean, no hardcoded text or colours. No backend, migration or prompt changes, so `dotnet` gates and the eval suite are not affected.

**Post-design re-check (after Phase 1)**: PASS. Watch points for tasks: (1) the dev panel, dev translations and `DevTokenAuthProvider` must only be referenced from `*.dev.ts` files or the dev i18n folder, or SC-004 fails; (2) the `effect` that writes session data into `ShellStateService` must not overwrite the dev preview (`?preview=design`).

## Project Structure

### Documentation (this feature)

```text
specs/002-web-signin-clinic-picker/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R12
├── data-model.md        # Phase 1: client models, storage keys, selection rules, state machine
├── quickstart.md        # Phase 1: validation guide
├── contracts/
│   ├── api-usage.md     # how the app calls /me and maps responses
│   ├── auth-provider.md # the sign-in boundary
│   └── routes.md        # routes, guards, screens, artboards
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/FrontBuddy.UI/
├── angular.json                          # + fileReplacements auth-build.dev.ts; serve proxyConfig; prod assets ignore i18n/dev/**
├── proxy.conf.json                       # NEW: /api → http://localhost:5028
├── package.json                          # + axe-core (dev)
├── public/i18n/
│   ├── uk.json, en.json                  # + auth.*, clinics.*, states.*
│   └── dev/uk.json, dev/en.json          # NEW: dev panel texts (not shipped in production)
└── src/
    ├── app/
    │   ├── app.config.ts                 # + provideAuth(), withInterceptors([...]), toast service
    │   ├── app.routes.ts                 # + auth feature (lazy), guards on shell, roleRoutes for setup areas
    │   ├── core/
    │   │   ├── auth/
    │   │   │   ├── auth-provider.ts                  # abstract boundary (contracts/auth-provider.md)
    │   │   │   ├── auth-session.model.ts
    │   │   │   ├── auth-build.ts                     # prod: UnavailableAuthProvider, DEV_SIGN_IN_PANEL = null
    │   │   │   ├── auth-build.dev.ts                 # dev: DevTokenAuthProvider, DevSignInPanelComponent
    │   │   │   ├── unavailable-auth-provider.ts
    │   │   │   ├── dev/dev-token-auth-provider.dev.ts
    │   │   │   ├── dev/dev-sign-in-panel.component.dev.ts
    │   │   │   ├── guards/ (signed-in, signed-out, session, clinic, picker, role).guard.ts
    │   │   │   ├── role-routes.ts                    # canMatch + same-path No-access fallback
    │   │   │   └── return-url.ts                     # in-app path sanitising
    │   │   ├── http/
    │   │   │   ├── auth.interceptor.ts
    │   │   │   ├── clinic.interceptor.ts             # + NO_CLINIC HttpContextToken
    │   │   │   ├── api-error.interceptor.ts
    │   │   │   └── problem-details.ts                # safe `code` reader
    │   │   ├── session/
    │   │   │   ├── session.service.ts                # /me, status, selection rules, sign-out, clinicLost
    │   │   │   ├── me-api.service.ts                 # GET /api/v1/me
    │   │   │   ├── current-user.model.ts
    │   │   │   ├── clinic-selection.store.ts         # sessionStorage + lastUsed (userId guard)
    │   │   │   ├── page-access.service.ts            # API 403 → No access in shell
    │   │   │   └── initials.ts
    │   │   ├── storage/browser-storage.ts            # safe local/session storage wrapper
    │   │   ├── shell/                                # model: nullable botMode/connection, optional city; resetClinicScoped(); preview gains theme=dark
    │   │   └── layout/
    │   │       ├── shell/shell.component.ts          # No-access overlay from PageAccessService, p-toast
    │   │       ├── sidebar/                          # switch clinic → /clinics (≥2 clinics), role meta, hide setup by role, hide bot card when null
    │   │       └── topbar/                           # sign out enabled, hide bot pill/connection when null
    │   ├── features/auth/
    │   │   ├── auth.routes.ts
    │   │   ├── pages/sign-in-page.component.*        # SignIn.dc.html + language switch + DEV_SIGN_IN_PANEL outlet
    │   │   ├── pages/clinic-picker-page.component.*  # ClinicPicker.dc.html
    │   │   ├── pages/account-state-page.component.ts # no-clinics | inactive | unlinked | unavailable (route data)
    │   │   └── components/clinic-card.component.ts
    │   └── shared/components/no-access-state.component.ts   # SystemStates.dc.html "No access"
    └── testing/
        ├── transloco-testing.ts                  # existing
        └── axe.ts                                # NEW: expectNoAxeViolations(fixture)
```

**Structure Decision**: Frontend-only change inside the existing Angular workspace `src/FrontBuddy.UI`, following its `CLAUDE.md` layout: app-wide auth/session/HTTP/guards in `core/`, the sign-in, picker and account-state screens as one lazy feature `features/auth`, and the presentational No-access state in `shared/`. The backend (`src/FrontBuddy.Api` and below) is untouched.

## Complexity Tracking

No constitution violations to justify.
