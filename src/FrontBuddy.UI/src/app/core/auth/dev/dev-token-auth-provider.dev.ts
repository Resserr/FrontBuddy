import { DOCUMENT, inject, Service, signal } from '@angular/core';
import { AuthProvider, SignInRequest, SignInResult } from '@core/auth/auth-provider';
import { AuthSession } from '@core/auth/auth-session.model';
import { BrowserStorage } from '@core/storage/browser-storage';

/* DEV ONLY: referenced only from auth-build.dev.ts, so it never reaches production builds. */

const TOKEN_KEY = 'fb.auth.devToken';
const SEGMENT = /^[A-Za-z0-9_-]+$/;

/**
 * Reads a JWT without verifying it, only to check its shape and expiry. The API is the real
 * check. Returns null when the value is not a JWT.
 */
export function parseDevToken(value: string): AuthSession | null {
  const token = value.trim();
  const parts = token.split('.');
  if (parts.length !== 3 || !parts.every((p) => SEGMENT.test(p))) {
    return null;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload: unknown = JSON.parse(atob(padded));
    if (typeof payload !== 'object' || payload === null) {
      return null;
    }
    const exp = (payload as { exp?: unknown }).exp;
    return { accessToken: token, expiresAt: typeof exp === 'number' ? exp * 1000 : null };
  } catch {
    return null;
  }
}

/** Development sign-in with a pasted `dotnet user-jwts` token, shared by all tabs. */
@Service()
export class DevTokenAuthProvider extends AuthProvider {
  readonly kind = 'dev-token' as const;
  private readonly storage = inject(BrowserStorage);
  private readonly current = signal<AuthSession | null>(null);
  readonly session = this.current.asReadonly();

  constructor() {
    super();
    this.current.set(this.usable(this.storage.local.get(TOKEN_KEY)));
    if (!this.current()) {
      this.storage.local.remove(TOKEN_KEY);
    }
    // Mirror sign-in and sign-out from other tabs.
    inject(DOCUMENT).defaultView?.addEventListener('storage', (event) => {
      if (event.key === TOKEN_KEY || event.key === null) {
        this.current.set(this.usable(this.storage.local.get(TOKEN_KEY)));
      }
    });
  }

  async signIn(request: SignInRequest): Promise<SignInResult> {
    if (request.kind !== 'dev-token') {
      return { ok: false, reason: 'not-available' };
    }
    const session = parseDevToken(request.token);
    if (!session) {
      return { ok: false, reason: 'malformed' };
    }
    this.storage.local.set(TOKEN_KEY, session.accessToken);
    this.current.set(session);
    return { ok: true };
  }

  async signOut(): Promise<void> {
    this.end();
  }

  expire(): void {
    this.end();
  }

  accessToken(): string | null {
    return this.current()?.accessToken ?? null;
  }

  private end(): void {
    this.storage.local.remove(TOKEN_KEY);
    this.current.set(null);
  }

  private usable(token: string | null): AuthSession | null {
    const session = token ? parseDevToken(token) : null;
    return session && (session.expiresAt === null || session.expiresAt > Date.now())
      ? session
      : null;
  }
}
