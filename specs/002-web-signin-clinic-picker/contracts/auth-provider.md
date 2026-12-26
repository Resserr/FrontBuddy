# Contract: Sign-in boundary (`AuthProvider`)

The only place that knows how a user signs in (FR-001). Everything else injects `AuthProvider`.

```ts
// core/auth/auth-provider.ts
export type AuthProviderKind = 'dev-token' | 'unavailable'; // later: 'entra'

export type SignInRequest =
  | { kind: 'dev-token'; token: string }
  | { kind: 'redirect' }; // "Sign in with Microsoft"

export type SignInResult =
  | { ok: true }
  | { ok: false; reason: 'malformed' | 'not-available' };

export abstract class AuthProvider {
  abstract readonly kind: AuthProviderKind;
  /** Current session, shared by all tabs; null when signed out. */
  abstract readonly session: Signal<AuthSession | null>;
  /** Starts a session. Validation against the API is done by SessionService. */
  abstract signIn(request: SignInRequest): Promise<SignInResult>;
  /** Ends the session on purpose (user action). */
  abstract signOut(): Promise<void>;
  /** Ends the session because the API rejected it (401). */
  abstract expire(): void;
  /** Token for the auth interceptor, or null. */
  abstract accessToken(): string | null;
}
```

## Implementations

| Class | Build | Behaviour |
|---|---|---|
| `DevTokenAuthProvider` | development (`auth-build.dev.ts`) | `signIn({kind:'dev-token'})` checks the token shape, reads `exp`, stores it in `localStorage['fb.auth.devToken']`, sets `session`. `{kind:'redirect'}` → `not-available`. Listens to the `storage` event so a sign-out in another tab clears `session` at the latest on the next API call. |
| `UnavailableAuthProvider` | production (`auth-build.ts`) | `session` always null; every `signIn` → `not-available`. Contains no dev code or strings. |
| `EntraAuthProvider` | later feature | MSAL redirect sign-in, `localStorage` cache. Replaces `UnavailableAuthProvider` in `auth-build.ts`. |

## Build wiring

`angular.json` → `build.configurations.development.fileReplacements` adds:

```json
{ "replace": "src/app/core/auth/auth-build.ts", "with": "src/app/core/auth/auth-build.dev.ts" }
```

`auth-build.ts` / `auth-build.dev.ts` both export `provideAuth(): Provider[]` and `DEV_SIGN_IN_PANEL: Type<unknown> | null`.

## Sign-in sequence (development)

1. User pastes a token in the developer-only panel and submits.
2. `AuthProvider.signIn` → `{ok:false, reason:'malformed'}` or a stored session.
3. `SessionService.load()` calls `/me`. 401 → `AuthProvider.expire()`, panel shows "Token not accepted". Other outcomes → [api-usage.md](api-usage.md).
4. On `ready`, navigate per selection rules to `returnUrl`, the default page, or `/clinics`.
