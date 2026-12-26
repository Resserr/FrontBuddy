import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoService } from '@jsverse/transloco';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { AuthProvider } from '@core/auth/auth-provider';
import { MeApi } from '@core/session/me-api.service';
import { SessionService } from '@core/session/session.service';
import { expectNoAxeViolations } from '@testing/axe';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { LVIV, TERNOPIL, userWith } from '@testing/session-fixtures';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ClinicPickerPageComponent } from './clinic-picker-page.component';

@Component({ template: '' })
class EmptyPage {}

describe('ClinicPickerPageComponent', () => {
  let session: SessionService;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('fb.clinic.lastUsed', JSON.stringify({ userId: 'u1', tenantId: 'c1' }));
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        provideRouter([
          { path: 'clinics', component: ClinicPickerPageComponent },
          { path: '**', component: EmptyPage },
        ]),
        providePrimeNG({ theme: 'none' }),
        MessageService,
        { provide: AuthProvider, useValue: new FakeAuthProvider() },
        {
          provide: MeApi,
          useValue: { get: async () => ({ kind: 'ok', user: userWith([LVIV, TERNOPIL]) }) },
        },
      ],
    });
    session = TestBed.inject(SessionService);
    await session.load();
    sessionStorage.clear(); // show the picker even though last used was applied
  });

  async function open() {
    const harness = await RouterTestingHarness.create('/clinics?returnUrl=%2Fstaff');
    return { harness, el: harness.routeNativeElement as HTMLElement };
  }

  it('greets the user and lists their clinics with roles and the last used one', async () => {
    const { el } = await open();
    expect(el.querySelector('h1')?.textContent).toMatch(/(Добрий (ранок|день|вечір)), Dev/);
    expect(el.textContent).toContain('У вас доступ до 2 клінік');
    const cards = el.querySelectorAll('[data-testid="clinic-card"]');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('Dev Clinic Lviv');
    expect(cards[0].textContent).toContain('Рецепція');
    expect(cards[1].textContent).toContain('Остання');
    expect(el.querySelector('[data-testid="account-email"]')?.textContent).toContain(
      'admin@frontbuddy.dev',
    );
    expect(el.textContent).toContain('Не бачите своєї клініки?');
    await expectNoAxeViolations(el);
  });

  it('opens a clinic and goes to the return URL', async () => {
    const { harness, el } = await open();
    (el.querySelectorAll('[data-testid="clinic-card"]')[0] as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(session.selectedClinicId()).toBe('c2');
    expect(TestBed.inject(Router).url).toBe('/staff');
  });

  it('signs out', async () => {
    const { harness, el } = await open();
    (el.querySelector('[data-testid="sign-out"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(session.status()).toBe('signed-out');
    expect(TestBed.inject(Router).url).toBe('/sign-in');
  });

  it('renders in English', async () => {
    TestBed.inject(TranslocoService).setActiveLang('en');
    const { el } = await open();
    expect(el.querySelector('h1')?.textContent).toMatch(/Good (morning|afternoon|evening), Dev/);
    expect(el.textContent).toContain('Last used');
    expect(el.textContent).toContain('Receptionist');
  });
});
