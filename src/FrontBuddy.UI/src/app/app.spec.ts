import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { AuthProvider } from '@core/auth/auth-provider';
import { MeApi, MeResult } from '@core/session/me-api.service';
import { SessionService } from '@core/session/session.service';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { LVIV, TERNOPIL, userWith } from '@testing/session-fixtures';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App routing', () => {
  let auth: FakeAuthProvider;
  let me: { get: ReturnType<typeof vi.fn> };

  function setup(result: MeResult, token: string | null = 'token-1') {
    localStorage.clear();
    sessionStorage.clear();
    auth = new FakeAuthProvider(token);
    me = { get: vi.fn().mockResolvedValue(result) };
    TestBed.configureTestingModule({
      imports: [App, getTranslocoTestingModule()],
      providers: [
        provideRouter(routes),
        providePrimeNG({ theme: 'none' }),
        MessageService,
        { provide: AuthProvider, useValue: auth },
        { provide: MeApi, useValue: me },
      ],
    });
  }

  const ok = (...memberships: (typeof TERNOPIL | typeof LVIV)[]): MeResult => ({
    kind: 'ok',
    user: userWith(memberships),
  });
  const url = () => TestBed.inject(Router).url;

  it('creates the app', () => {
    setup(ok(TERNOPIL));
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('sends a signed-out visitor to sign-in, remembering the page', async () => {
    setup(ok(TERNOPIL), null);
    await RouterTestingHarness.create('/conversations');
    expect(url()).toBe('/sign-in?returnUrl=%2Fconversations');
    expect(me.get).not.toHaveBeenCalled();
  });

  it('takes a one-clinic user straight to /bookings inside the shell', async () => {
    setup(ok(TERNOPIL));
    const harness = await RouterTestingHarness.create('/');
    expect(url()).toBe('/bookings');
    expect(harness.routeNativeElement?.querySelector('app-sidebar')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Вхідні запити');
  });

  it('redirects /settings to /settings/telegram for an owner, also on a cold deep link', async () => {
    setup(ok(TERNOPIL));
    const harness = await RouterTestingHarness.create('/settings');
    expect(url()).toBe('/settings/telegram');
    expect(harness.routeNativeElement?.querySelector('app-no-access-page')).toBeNull();
  });

  it('redirects unknown paths to /bookings', async () => {
    setup(ok(TERNOPIL));
    await RouterTestingHarness.create('/does-not-exist');
    expect(url()).toBe('/bookings');
  });

  it('shows "No access" at the same URL when the role cannot use the page', async () => {
    setup(ok(LVIV));
    const harness = await RouterTestingHarness.create('/settings/telegram');
    expect(url()).toBe('/settings/telegram');
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('app-no-access-page')).not.toBeNull();
    expect(el.textContent).toContain('Ваша роль — «Рецепція»');
  });

  it('shows the picker to a user with several clinics and no last used clinic', async () => {
    setup(ok(LVIV, TERNOPIL));
    const harness = await RouterTestingHarness.create('/conversations');
    expect(url()).toBe('/clinics?returnUrl=%2Fconversations');
    const cards = harness.routeNativeElement?.querySelectorAll('[data-testid="clinic-card"]');
    expect(cards?.length).toBe(2);

    (cards?.[1] as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(url()).toBe('/conversations');
    expect(TestBed.inject(SessionService).selectedClinic()?.name).toBe('Dev Clinic Ternopil');
  });

  it('skips the picker for a one-clinic user who opens it', async () => {
    setup(ok(TERNOPIL));
    await RouterTestingHarness.create('/clinics');
    expect(url()).toBe('/bookings');
  });

  it('sends a signed-in user away from the sign-in page', async () => {
    setup(ok(TERNOPIL));
    await RouterTestingHarness.create('/sign-in');
    expect(url()).toBe('/bookings');
  });

  it('shows the session-ended notice when a kept sign-in is rejected', async () => {
    setup({ kind: 'unauthenticated' });
    const harness = await RouterTestingHarness.create('/staff');
    expect(url()).toBe('/sign-in?returnUrl=%2Fstaff&reason=expired');
    expect(auth.session()).toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain('Сеанс завершився');
  });

  it.each([
    [{ kind: 'ok', user: userWith([]) }, '/account/no-clinics'],
    [{ kind: 'inactive' }, '/account/inactive'],
    [{ kind: 'unlinked' }, '/account/unlinked'],
    [{ kind: 'unavailable' }, '/account/unavailable'],
  ] as const)('routes %o to %s', async (result, path) => {
    setup(result);
    await RouterTestingHarness.create('/bookings');
    expect(url()).toBe(`${path}?returnUrl=%2Fbookings`);
  });

  it('keeps work pages unreachable after sign-out, also via Back', async () => {
    setup(ok(TERNOPIL));
    const harness = await RouterTestingHarness.create('/bookings');
    await harness.navigateByUrl('/conversations');
    await TestBed.inject(SessionService).signOut();
    expect(url()).toBe('/sign-in');

    await harness.navigateByUrl('/bookings');
    expect(url()).toBe('/sign-in?returnUrl=%2Fbookings');

    TestBed.inject(Location).back();
    await harness.fixture.whenStable();
    expect(url().startsWith('/sign-in')).toBe(true);
  });

  it('shows the clinic-lost notice on the picker, outside the shell (FR-023)', async () => {
    setup(ok(LVIV, TERNOPIL));
    localStorage.setItem('fb.clinic.lastUsed', JSON.stringify({ userId: 'u1', tenantId: 'c1' }));
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/bookings');
    await fixture.whenStable();

    me.get.mockResolvedValue({
      kind: 'ok',
      user: userWith([LVIV, { ...TERNOPIL, tenantId: 'c3' }]),
    });
    await TestBed.inject(SessionService).clinicLost();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(url()).toBe('/clinics');
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-clinic-picker-page')).not.toBeNull();
    expect(el.querySelector('app-shell')).toBeNull();
    expect(el.textContent).toContain('У вас більше немає доступу до «Dev Clinic Ternopil»');
  });
});
