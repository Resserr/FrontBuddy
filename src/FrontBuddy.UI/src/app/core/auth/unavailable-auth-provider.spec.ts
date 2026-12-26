import { TestBed } from '@angular/core/testing';
import { UnavailableAuthProvider } from './unavailable-auth-provider';

describe('UnavailableAuthProvider', () => {
  it('is never signed in and reports sign-in as not available', async () => {
    const auth = TestBed.inject(UnavailableAuthProvider);
    expect(auth.kind).toBe('unavailable');
    expect(auth.session()).toBeNull();
    expect(auth.accessToken()).toBeNull();
    expect(await auth.signIn()).toEqual({ ok: false, reason: 'not-available' });
  });
});
