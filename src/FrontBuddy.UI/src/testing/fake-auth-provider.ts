import { signal } from '@angular/core';
import { AuthProvider, AuthProviderKind, SignInResult } from '@core/auth/auth-provider';
import { AuthSession } from '@core/auth/auth-session.model';

/** In-memory AuthProvider for specs. */
export class FakeAuthProvider extends AuthProvider {
  kind: AuthProviderKind = 'dev-token';
  readonly current = signal<AuthSession | null>(null);
  readonly session = this.current.asReadonly();
  signOutCalls = 0;
  expireCalls = 0;

  constructor(token: string | null = 'token-1') {
    super();
    if (token) {
      this.current.set({ accessToken: token, expiresAt: null });
    }
  }

  async signIn(): Promise<SignInResult> {
    return { ok: false, reason: 'not-available' };
  }

  async signOut(): Promise<void> {
    this.signOutCalls++;
    this.current.set(null);
  }

  expire(): void {
    this.expireCalls++;
    this.current.set(null);
  }

  accessToken(): string | null {
    return this.current()?.accessToken ?? null;
  }
}
