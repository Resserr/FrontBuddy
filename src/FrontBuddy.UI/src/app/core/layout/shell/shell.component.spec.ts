import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { AuthProvider } from '@core/auth/auth-provider';
import { MeApi } from '@core/session/me-api.service';
import { PageAccessService } from '@core/session/page-access.service';
import { SessionService } from '@core/session/session.service';
import { expectNoAxeViolations } from '@testing/axe';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { TERNOPIL, userWith } from '@testing/session-fixtures';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ShellComponent } from './shell.component';

@Component({ template: '<h1>Page</h1>' })
class Page {}

describe('ShellComponent with a signed-in user', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        provideRouter([
          { path: '', component: ShellComponent, children: [{ path: '**', component: Page }] },
        ]),
        providePrimeNG({ theme: 'none' }),
        MessageService,
        { provide: AuthProvider, useValue: new FakeAuthProvider() },
        {
          provide: MeApi,
          useValue: { get: async () => ({ kind: 'ok', user: userWith([TERNOPIL]) }) },
        },
      ],
    });
    await TestBed.inject(SessionService).load();
  });

  const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`);

  it('shows the real user, clinic and role and no sample or no-data parts', async () => {
    const harness = await RouterTestingHarness.create('/bookings');
    const el = harness.routeNativeElement as HTMLElement;
    expect(q(el, 'clinic-current')?.textContent).toContain('Dev Clinic Ternopil');
    expect(q(el, 'clinic-current')?.textContent).toContain('Власник');
    expect(q(el, 'clinic-switcher')).toBeNull();
    expect(q(el, 'account')?.textContent).toContain('Dev Admin');
    expect(q(el, 'account')?.textContent).toContain('DA');
    expect(q(el, 'bot-test')).toBeNull();
    expect(q(el, 'bot-live')).toBeNull();
    expect(q(el, 'bot-mode')).toBeNull();
    expect(q(el, 'connection')).toBeNull();
    expect(el.textContent).not.toContain('Посмішка');
    await expectNoAxeViolations(el);
  });

  it('shows "No access" in place of the page when the API denies it', async () => {
    const harness = await RouterTestingHarness.create('/bookings');
    TestBed.inject(PageAccessService).deny();
    harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    expect(q(el, 'no-access-title')?.textContent).toContain('Немає доступу');
    expect(el.textContent).toContain('Ваша роль — «Власник»');
  });
});
