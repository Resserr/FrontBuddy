# Contract: Routes and screens

| Path | Guards | Screen | Artboard |
|---|---|---|---|
| `/sign-in` | `signedOutGuard` | Sign-in page; dev panel in dev builds; `?reason=expired` shows the session-ended notice | `SignIn.dc.html` |
| `/clinics` | `signedInGuard`, `pickerGuard` (loads the session) | Clinic picker | `ClinicPicker.dc.html` |
| `/account/no-clinics` | `signedInGuard`, `accountStateGuard` | No clinic access | `SystemStates.dc.html` (empty/no-access style) |
| `/account/inactive` | `signedInGuard`, `accountStateGuard` | Account not active | `SystemStates.dc.html` |
| `/account/unlinked` | `signedInGuard`, `accountStateGuard` | Sign-in can't be linked | `SystemStates.dc.html` |
| `/account/unavailable` | `signedInGuard`, `accountStateGuard` | API unavailable, Try again | `SystemStates.dc.html` (error card) |
| `/` (shell) | `signedInGuard`, `sessionGuard`, `clinicGuard` | Shell; default child `bookings` | `Sidebar`, `Topbar` |
| `/bookings`, `/conversations` | (shell) | All roles | — |
| `/knowledge/**`, `/settings/**`, `/staff/**` | (shell) + `canMatch: roleGuard(['owner','administrator'])`, fallback same path → No access | Owner/Administrator; others see "No access" with URL kept | `SystemStates.dc.html` (no-access) |
| `**` | — | Redirect to `/` | — |

- Every guarded redirect carries `returnUrl` (in-app path only: starts with one `/`, not `/sign-in`, `/clinics`, `/account/*`).
- `sessionGuard` sends each non-`ready` status to its `/account/*` page; the `/account/*` pages send a user whose status is `ready` back to `/`.
- All auth/account pages are one lazy feature: `features/auth/auth.routes.ts`, mounted at `sign-in`, `clinics` and `account` (named exports `SIGN_IN_ROUTES`, `CLINICS_ROUTES`, `ACCOUNT_ROUTES`). An empty-path parent with lazy children would also match `/` and render nothing.
- Guards that `await` call every `inject()` before the first `await` (injection context). `clinicGuard` and `roleGuard` await `SessionService.load()` themselves: Angular starts a route's guards together, and `canMatch` runs before the parent's `canActivate`. The No access component is presentational and lives in `shared/components/`.
- Each page sets a translated title (`TranslocoTitleStrategy`) and moves focus to its `h1` on entry.
