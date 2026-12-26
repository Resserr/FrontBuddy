import { Service, signal } from '@angular/core';
import { AuthProvider, SignInResult } from './auth-provider';
import { AuthSession } from './auth-session.model';

/**
 * Production sign-in until Entra External ID is wired: never signed in, and "Sign in with
 * Microsoft" reports that sign-in is not available yet. Contains no development code.
 */
@Service()
export class UnavailableAuthProvider extends AuthProvider {
  readonly kind = 'unavailable' as const;
  readonly session = signal<AuthSession | null>(null).asReadonly();

  async signIn(): Promise<SignInResult> {
    return { ok: false, reason: 'not-available' };
  }

  async signOut(): Promise<void> {
    // Nothing to end.
  }

  expire(): void {
    // Nothing to end.
  }

  accessToken(): string | null {
    return null;
  }
}
