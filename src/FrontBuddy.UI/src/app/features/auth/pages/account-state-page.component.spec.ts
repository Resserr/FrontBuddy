import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoService } from '@jsverse/transloco';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { AuthProvider } from '@core/auth/auth-provider';
import { MeApi, MeResult } from '@core/session/me-api.service';
import { SessionService } from '@core/session/session.service';
import { expectNoAxeViolations } from '@testing/axe';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { TERNOPIL, userWith } from '@testing/session-fixtures';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ACCOUNT_ROUTES } from '../auth.routes';
// Loaded eagerly: in jsdom, the first lazy import of this page stalls the timer queue axe needs.
import './account-state-page.component';

@Component({ template: '' })
class EmptyPage {}

describe('AccountStatePageComponent', () => {
  let me: { get: ReturnType<typeof vi.fn> };

  function setup(result: MeResult) {
    me = { get: vi.fn().mockResolvedValue(result) };
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        provideRouter([
          { path: 'account', children: ACCOUNT_ROUTES },
          { path: '**', component: EmptyPage },
        ]),
        providePrimeNG({ theme: 'none' }),
        MessageService,
        { provide: AuthProvider, useValue: new FakeAuthProvider() },
        { provide: MeApi, useValue: me },
      ],
    });
  }

  async function open(url: string) {
    const harness = await RouterTestingHarness.create(url);
    return { harness, el: harness.routeNativeElement as HTMLElement };
  }

  it('explains "no clinic access" with the signed-in email', async () => {
    setup({ kind: 'ok', user: userWith([]) });
    const { el } = await open('/account/no-clinics');
    expect(el.querySelector('h1')?.textContent).toContain('Немає доступу до жодної клініки');
    expect(el.textContent).toContain('admin@frontbuddy.dev');
    expect(el.querySelector('[data-testid="sign-out"]')).not.toBeNull();
    await expectNoAxeViolations(el);
  });

  it.each([
    [{ kind: 'inactive' }, '/account/inactive', 'Акаунт неактивний'],
    [{ kind: 'unlinked' }, '/account/unlinked', 'не вдається повʼязати'],
  ] as const)('shows %o', async (result, url, text) => {
    setup(result);
    const { el } = await open(url);
    expect(el.querySelector('h1')?.textContent).toContain(text);
    expect(el.querySelector('[data-testid="retry"]')).toBeNull();
  });

  it('retries when the API was unavailable and goes back to the page', async () => {
    setup({ kind: 'unavailable' });
    const { harness, el } = await open('/account/unavailable?returnUrl=%2Fconversations');
    expect(el.querySelector('h1')?.textContent).toContain('Не вдалося підключитися');
    await expectNoAxeViolations(el);

    me.get.mockResolvedValue({ kind: 'ok', user: userWith([TERNOPIL]) });
    (el.querySelector('[data-testid="retry"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(SessionService).status()).toBe('ready');
    expect(TestBed.inject(Router).url).toBe('/conversations');
  });

  it('leaves a page that does not match the status (after a reload of the URL)', async () => {
    setup({ kind: 'ok', user: userWith([TERNOPIL]) });
    await open('/account/unavailable');
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('renders in English', async () => {
    setup({ kind: 'inactive' });
    TestBed.inject(TranslocoService).setActiveLang('en');
    const { el } = await open('/account/inactive');
    expect(el.querySelector('h1')?.textContent).toContain('Account not active');
  });
});
