# Quickstart: validate sign-in and clinic selection

How to prove the feature works end to end. Behaviour details: [contracts/](contracts/), [data-model.md](data-model.md).

## Prerequisites

- Local SQL Server running and the API connection string set (repo `CLAUDE.md`, "Backend commands").
- API: `dotnet run --project src/FrontBuddy.Api` (http://localhost:5028). Development startup seeds the dev user (Platform Admin, two clinics: Ternopil/Owner, Lviv/Receptionist).
- Tokens (from repo root):
  - Two clinics: `dotnet user-jwts create --project src/FrontBuddy.Api --name dev-admin --claim email=admin@frontbuddy.dev --claim "name=Dev Admin" --output token`
  - No clinics (new user is created on first sign-in): `dotnet user-jwts create --project src/FrontBuddy.Api --name dev-nobody --claim email=nobody@frontbuddy.dev --claim "name=Dev Nobody" --output token`
  - One clinic: no seeded user has exactly one clinic. Use the unit tests for that path, or add a membership by hand in the local DB.
- UI: `cd src/FrontBuddy.UI && npm start` → http://localhost:4200 (proxies `/api` to the API).

## Automated checks (from `src/FrontBuddy.UI`)

```bash
npm run build                      # production build, no warnings
npm test -- --watch=false          # unit + component specs, incl. axe checks
npx prettier --check src
# SC-004: no developer sign-in in the production bundle (expect no output)
grep -rl -e "dev.signIn." -e "app-dev-sign-in-panel" dist/ ; test -d dist/FrontBuddy.UI/browser/i18n/dev && echo "dev i18n shipped"
```

Specs cover: selection rules (all five branches), last-used user-id guard, per-tab vs shared storage, every `/me` outcome, interceptors (headers only on `/api/`, no `X-Clinic-Id` on `/me`), 401/403 handling, `returnUrl` sanitising, role fallback routes, initials, and axe on each screen.

## Manual walkthrough

1. **Sign in (US1)**: open http://localhost:4200/conversations → redirected to `/sign-in?returnUrl=%2Fconversations`. The page matches `SignIn.dc.html` plus a small "Development only" panel. Paste the dev-admin token → picker (two clinics).
2. **Picker (US2)**: both clinics listed with initials, name and role (Owner, Receptionist); greeting uses "Dev". Open Ternopil → lands on `/conversations`. Sidebar: clinic name + "Owner"; top bar: "Dev Admin", "DA", "Platform admin". No test-mode card, bot pill or connection label.
3. **Headers**: DevTools → Network: `/api/v1/me` has `Authorization` and no `X-Clinic-Id`. (Clinic-scoped calls appear with later features; the interceptor spec covers them now.)
4. **Reload and tabs**: reload → same clinic, no picker. Open a new tab at http://localhost:4200 → signed in, opens in Ternopil (last used). In tab 2 switch to Lviv → tab 1 still shows Ternopil after reload.
5. **Role page by link (clarification 3)**: in the Lviv (Receptionist) tab open http://localhost:4200/settings/telegram → "No access" state, URL unchanged, Setup items hidden in the sidebar.
6. **Sign out (US3)**: account menu → Sign out → `/sign-in`. Back button → stays on sign-in. Paste the dev-nobody token → "No clinic access" with `nobody@frontbuddy.dev`; Ternopil is not auto-selected (different user id).
7. **Errors (US4)**:
   - Stop the API, reload → "API unavailable"; start it, Try again → back in the app.
   - Paste an expired or garbage token → "Token not accepted", still on sign-in.
   - Session ended: in DevTools → Application → Local Storage, edit `fb.auth.devToken` to a different valid-looking token, then navigate → `/sign-in?reason=expired` notice; sign in again → returns to the page.
   - Account not active: set the dev user's status to Suspended in the local DB, reload → "Account not active". Restore it.
8. **Language (US5)**: switch to English on the sign-in page; every screen above in English; switch back in the top bar.
9. **Design review (SC-006a)**: compare each screen side by side with its artboard in light, then with `?preview=design&theme=dark` (dev only) in dark. Expected differences only: no-data parts (spec Assumptions), the dev panel, and the Ukrainian greeting using the nominative first name instead of the vocative (research R10). Check text contrast in both themes by eye or a browser contrast tool.
10. **Storage audit (FR-004)**: Local Storage holds only `fb.auth.devToken`, `fb.clinic.lastUsed`, `fb.uiLang`; Session Storage only `fb.clinic.selected`. No names or emails anywhere; console has no token, email or name.
