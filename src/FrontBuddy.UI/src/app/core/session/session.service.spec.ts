import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthProvider } from '@core/auth/auth-provider';
import { ShellStateService } from '@core/shell/shell-state.service';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { LVIV, TERNOPIL, userWith } from '@testing/session-fixtures';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { MeApi, MeResult } from './me-api.service';
import { SessionService } from './session.service';

@Component({ template: '' })
class EmptyPage {}

describe('SessionService', () => {
  let auth: FakeAuthProvider;
  let me: { get: ReturnType<typeof vi.fn> };
  let shell: ShellStateService;
  let messages: MessageService;

  function setup(result: MeResult, token: string | null = 'token-1') {
    localStorage.clear();
    sessionStorage.clear();
    auth = new FakeAuthProvider(token);
    me = { get: vi.fn().mockResolvedValue(result) };
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        provideRouter([{ path: '**', component: EmptyPage }]),
        MessageService,
        { provide: AuthProvider, useValue: auth },
        { provide: MeApi, useValue: me },
      ],
    });
    shell = TestBed.inject(ShellStateService);
    messages = TestBed.inject(MessageService);
    return TestBed.inject(SessionService);
  }

  const ok = (...memberships: (typeof TERNOPIL | typeof LVIV)[]): MeResult => ({
    kind: 'ok',
    user: userWith(memberships),
  });

  describe('load', () => {
    it('is signed-out without a session and does not call the API', async () => {
      const session = setup(ok(TERNOPIL), null);
      expect(await session.load()).toBe('signed-out');
      expect(me.get).not.toHaveBeenCalled();
    });

    it.each([
      [{ kind: 'inactive' }, 'inactive'],
      [{ kind: 'unlinked' }, 'unlinked'],
      [{ kind: 'unavailable' }, 'unavailable'],
    ] as const)('maps %o to %s', async (result, status) => {
      const session = setup(result);
      expect(await session.load()).toBe(status);
      expect(session.user()).toBeNull();
      expect(auth.session()).not.toBeNull();
    });

    it('expires the sign-in on unauthenticated', async () => {
      const session = setup({ kind: 'unauthenticated' });
      expect(await session.load()).toBe('signed-out');
      expect(auth.expireCalls).toBe(1);
      expect(auth.session()).toBeNull();
    });

    it('deduplicates concurrent loads and caches per sign-in', async () => {
      const session = setup(ok(TERNOPIL));
      await Promise.all([session.load(), session.load()]);
      await session.load();
      expect(me.get).toHaveBeenCalledTimes(1);
      await session.reload();
      expect(me.get).toHaveBeenCalledTimes(2);
    });

    it('tries again after unavailable', async () => {
      const session = setup({ kind: 'unavailable' });
      await session.load();
      me.get.mockResolvedValue(ok(TERNOPIL));
      expect(await session.load()).toBe('ready');
    });
  });

  describe('selection rules', () => {
    it('1. no clinics → no-clinics', async () => {
      const session = setup(ok());
      expect(await session.load()).toBe('no-clinics');
      expect(session.selectedClinicId()).toBeNull();
    });

    it('2. keeps a valid tab clinic even when last used differs', async () => {
      const session = setup(ok(LVIV, TERNOPIL));
      sessionStorage.setItem('fb.clinic.selected', 'c2');
      localStorage.setItem('fb.clinic.lastUsed', JSON.stringify({ userId: 'u1', tenantId: 'c1' }));
      await session.load();
      expect(session.selectedClinicId()).toBe('c2');
    });

    it('3. selects the only clinic', async () => {
      const session = setup(ok(TERNOPIL));
      await session.load();
      expect(session.selectedClinic()?.name).toBe('Dev Clinic Ternopil');
      expect(session.role()).toBe('owner');
    });

    it('4. selects last used for the same user in a new tab', async () => {
      const session = setup(ok(LVIV, TERNOPIL));
      localStorage.setItem('fb.clinic.lastUsed', JSON.stringify({ userId: 'u1', tenantId: 'c1' }));
      await session.load();
      expect(session.selectedClinicId()).toBe('c1');
      expect(sessionStorage.getItem('fb.clinic.selected')).toBe('c1');
    });

    it('4. ignores another user’s last used clinic', async () => {
      const session = setup(ok(LVIV, TERNOPIL));
      localStorage.setItem('fb.clinic.lastUsed', JSON.stringify({ userId: 'u9', tenantId: 'c1' }));
      await session.load();
      expect(session.selectedClinicId()).toBeNull();
    });

    it('5. no selection otherwise (picker), dropping a stale tab clinic', async () => {
      const session = setup(ok(LVIV, TERNOPIL));
      sessionStorage.setItem('fb.clinic.selected', 'gone');
      await session.load();
      expect(session.status()).toBe('ready');
      expect(session.selectedClinicId()).toBeNull();
      expect(sessionStorage.getItem('fb.clinic.selected')).toBeNull();
      expect(session.homeFor('/staff')).toBe('/clinics?returnUrl=%2Fstaff');
    });
  });

  describe('selectClinic', () => {
    it('rejects ids that are not the user’s clinics', async () => {
      const session = setup(ok(TERNOPIL));
      await session.load();
      expect(() => session.selectClinic('c2')).toThrow();
    });

    it('writes tab and last used, and resets clinic data on switch', async () => {
      const session = setup(ok(LVIV, TERNOPIL));
      await session.load();
      session.selectClinic('c1');
      shell.inboxCount.set(5);
      session.selectClinic('c2');
      expect(sessionStorage.getItem('fb.clinic.selected')).toBe('c2');
      expect(session.lastUsedClinicId()).toBe('c2');
      expect(shell.inboxCount()).toBe(0);
    });
  });

  describe('shell sync', () => {
    it('writes the real user, clinic and role into the shell', async () => {
      const session = setup(ok(TERNOPIL));
      await session.load();
      TestBed.tick();
      expect(shell.user()).toEqual({ name: 'Dev Admin', initials: 'DA', isPlatformAdmin: false });
      expect(shell.clinic()).toEqual({ name: 'Dev Clinic Ternopil', initials: 'DC' });
      expect(shell.role()).toBe('owner');
    });

    it('leaves the dev preview data alone', async () => {
      const session = setup(ok(TERNOPIL));
      shell.previewActive.set(true);
      shell.clinic.set({ name: 'Preview', initials: 'PR' });
      await session.load();
      TestBed.tick();
      expect(shell.clinic()?.name).toBe('Preview');
    });
  });

  describe('signOut', () => {
    it('ends the session, clears the tab and keeps last used for the same user only', async () => {
      const session = setup(ok(LVIV, TERNOPIL));
      await session.load();
      session.selectClinic('c1');
      await session.signOut();
      expect(auth.signOutCalls).toBe(1);
      expect(session.status()).toBe('signed-out');
      expect(session.user()).toBeNull();
      expect(sessionStorage.getItem('fb.clinic.selected')).toBeNull();
      expect(TestBed.inject(Router).url).toBe('/sign-in');

      // A different user signs in on the same browser: last used is not applied.
      auth.current.set({ accessToken: 'token-2', expiresAt: null });
      me.get.mockResolvedValue({ kind: 'ok', user: userWith([LVIV, TERNOPIL], { id: 'u2' }) });
      await session.load();
      expect(session.selectedClinicId()).toBeNull();
    });
  });

  describe('clinicLost', () => {
    it('notifies, drops the clinic and re-applies the rules', async () => {
      const session = setup(ok(LVIV, TERNOPIL));
      await session.load();
      session.selectClinic('c1');
      const add = vi.spyOn(messages, 'add');
      me.get.mockResolvedValue(ok(LVIV));
      await session.clinicLost();
      expect(add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'warn', detail: expect.stringContaining('Ternopil') }),
      );
      expect(session.selectedClinicId()).toBe('c2');
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('goes to the no-clinics page when none remain', async () => {
      const session = setup(ok(TERNOPIL));
      await session.load();
      me.get.mockResolvedValue(ok());
      await session.clinicLost();
      expect(session.status()).toBe('no-clinics');
      expect(TestBed.inject(Router).url).toBe('/account/no-clinics');
    });
  });
});
