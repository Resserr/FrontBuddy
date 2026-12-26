import { Signal } from '@angular/core';
import { AuthSession } from './auth-session.model';

export type AuthProviderKind = 'dev-token' | 'unavailable'; // later: 'entra'

export type SignInRequest = { kind: 'dev-token'; token: string } | { kind: 'redirect' }; // "Sign in with Microsoft"

export type SignInResult = { ok: true } | { ok: false; reason: 'malformed' | 'not-available' };

/**
 * The only place that knows how a user signs in (spec FR-001). Guards, interceptors, the
 * session and pages depend on this class only. Entra External ID later replaces the
 * production implementation in `auth-build.ts`; nothing else changes.
 */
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
