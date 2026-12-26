import { TestBed } from '@angular/core/testing';
import { DevTokenAuthProvider, parseDevToken } from './dev-token-auth-provider.dev';

function jwt(payload: object): string {
  const enc = (o: object) =>
    btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${enc({ alg: 'HS256' })}.${enc(payload)}.c2ln`;
}

const future = Math.floor(Date.now() / 1000) + 3600;
const past = Math.floor(Date.now() / 1000) - 60;

describe('parseDevToken', () => {
  it('reads exp in ms', () => {
    expect(parseDevToken(` ${jwt({ exp: future })} `)).toEqual({
      accessToken: jwt({ exp: future }),
      expiresAt: future * 1000,
    });
  });

  it.each(['', 'abc', 'a.b', 'a.b.c.d', 'a.!!.c', 'eyJ.bm90IGpzb24.c2ln'])(
    'rejects %s',
    (value) => {
      expect(parseDevToken(value)).toBeNull();
    },
  );
});

describe('DevTokenAuthProvider', () => {
  beforeEach(() => localStorage.clear());

  it('signs in with a well-formed token and stores it for all tabs', async () => {
    const auth = TestBed.inject(DevTokenAuthProvider);
    const token = jwt({ exp: future });
    expect(await auth.signIn({ kind: 'dev-token', token })).toEqual({ ok: true });
    expect(auth.accessToken()).toBe(token);
    expect(localStorage.getItem('fb.auth.devToken')).toBe(token);
  });

  it('rejects a malformed token without storing it', async () => {
    const auth = TestBed.inject(DevTokenAuthProvider);
    expect(await auth.signIn({ kind: 'dev-token', token: 'nope' })).toEqual({
      ok: false,
      reason: 'malformed',
    });
    expect(auth.session()).toBeNull();
    expect(localStorage.getItem('fb.auth.devToken')).toBeNull();
  });

  it('reports the Microsoft redirect as not available', async () => {
    const auth = TestBed.inject(DevTokenAuthProvider);
    expect(await auth.signIn({ kind: 'redirect' })).toEqual({
      ok: false,
      reason: 'not-available',
    });
  });

  it('restores a stored token and drops an expired one', () => {
    localStorage.setItem('fb.auth.devToken', jwt({ exp: future }));
    expect(TestBed.inject(DevTokenAuthProvider).session()).not.toBeNull();

    TestBed.resetTestingModule();
    localStorage.setItem('fb.auth.devToken', jwt({ exp: past }));
    expect(TestBed.inject(DevTokenAuthProvider).session()).toBeNull();
    expect(localStorage.getItem('fb.auth.devToken')).toBeNull();
  });

  it('ends the session on sign-out and expiry', async () => {
    const auth = TestBed.inject(DevTokenAuthProvider);
    await auth.signIn({ kind: 'dev-token', token: jwt({}) });
    auth.expire();
    expect(auth.session()).toBeNull();
    await auth.signIn({ kind: 'dev-token', token: jwt({}) });
    await auth.signOut();
    expect(localStorage.getItem('fb.auth.devToken')).toBeNull();
  });

  it('follows a sign-out in another tab', async () => {
    const auth = TestBed.inject(DevTokenAuthProvider);
    await auth.signIn({ kind: 'dev-token', token: jwt({}) });
    localStorage.removeItem('fb.auth.devToken');
    window.dispatchEvent(new StorageEvent('storage', { key: 'fb.auth.devToken' }));
    expect(auth.session()).toBeNull();
  });
});
