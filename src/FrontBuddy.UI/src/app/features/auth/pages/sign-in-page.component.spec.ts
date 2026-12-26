import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoService } from '@jsverse/transloco';
import { providePrimeNG } from 'primeng/config';
import { AuthProvider } from '@core/auth/auth-provider';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { expectNoAxeViolations } from '@testing/axe';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { SignInPageComponent } from './sign-in-page.component';

describe('SignInPageComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        provideRouter([{ path: 'sign-in', component: SignInPageComponent }]),
        providePrimeNG({ theme: 'none' }),
        { provide: AuthProvider, useValue: new FakeAuthProvider(null) },
      ],
    });
  });

  async function open(url = '/sign-in') {
    const harness = await RouterTestingHarness.create(url);
    return { harness, el: harness.routeNativeElement as HTMLElement };
  }

  const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`);

  // Unit tests build with the development configuration, so DEV_SIGN_IN_PANEL is set here.
  // Its absence from production output is checked on the build (quickstart, SC-004).
  it('renders the designed page plus the developer-only panel', async () => {
    const { el } = await open();
    expect(el.querySelector('h1')?.textContent).toContain('Вхід до FrontBuddy');
    expect(q(el, 'sign-in-microsoft')?.textContent).toContain('Увійти через Microsoft');
    expect(el.textContent).toContain('Без паролів');
    expect(el.querySelector('app-dev-sign-in-panel')).not.toBeNull();
    expect(q(el, 'session-expired')).toBeNull();
    await expectNoAxeViolations(el);
  });

  it('says Microsoft sign-in is not available yet', async () => {
    const { harness, el } = await open();
    (q(el, 'sign-in-microsoft') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(q(el, 'sign-in-not-available')?.textContent).toContain('ще недоступний');
  });

  it('shows the session-ended notice', async () => {
    const { el } = await open('/sign-in?reason=expired');
    expect(q(el, 'session-expired')?.textContent).toContain('Сеанс завершився');
  });

  it('renders in English and shares the language with the rest of the app', async () => {
    TestBed.inject(UiLanguageService).setLang('en');
    const { el } = await open();
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('en');
    expect(el.querySelector('h1')?.textContent).toContain('Sign in to FrontBuddy');
    expect(q(el, 'sign-in-microsoft')?.textContent).toContain('Sign in with Microsoft');
    expect(localStorage.getItem('fb.uiLang')).toBe('en');
    await expectNoAxeViolations(el);
  });
});
