import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { providePrimeNG } from 'primeng/config';
import { AuthProvider } from '@core/auth/auth-provider';
import { SessionService, SessionStatus } from '@core/session/session.service';
import { expectNoAxeViolations } from '@testing/axe';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import devEn from '../../../../../public/i18n/dev/en.json';
import devUk from '../../../../../public/i18n/dev/uk.json';
import { DevSignInPanelComponent } from './dev-sign-in-panel.component.dev';

@Component({ template: '' })
class EmptyPage {}

@Component({ imports: [DevSignInPanelComponent], template: '<app-dev-sign-in-panel />' })
class Host {}

describe('DevSignInPanelComponent', () => {
  let auth: { signIn: ReturnType<typeof vi.fn> };
  let session: { load: ReturnType<typeof vi.fn>; homeFor: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = { signIn: vi.fn().mockResolvedValue({ ok: true }) };
    session = {
      load: vi.fn<() => Promise<SessionStatus>>().mockResolvedValue('ready'),
      homeFor: vi.fn().mockReturnValue('/conversations'),
    };
    TestBed.configureTestingModule({
      imports: [
        getTranslocoTestingModule({
          langs: { 'dev/uk': devUk, 'dev/en': devEn },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([
          { path: 'sign-in', component: Host },
          { path: '**', component: EmptyPage },
        ]),
        providePrimeNG({ theme: 'none' }),
        { provide: AuthProvider, useValue: auth },
        { provide: SessionService, useValue: session },
      ],
    });
  });

  async function open() {
    const harness = await RouterTestingHarness.create('/sign-in?returnUrl=%2Fconversations');
    const el = harness.routeNativeElement as HTMLElement;
    return { harness, el };
  }

  async function submit(harness: RouterTestingHarness, el: HTMLElement, token: string) {
    const input = el.querySelector('[data-testid="dev-token"]') as HTMLTextAreaElement;
    input.value = token;
    input.dispatchEvent(new Event('input'));
    (el.querySelector('[data-testid="dev-sign-in"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('is clearly marked as development only and shows the user-jwts command', async () => {
    const { el } = await open();
    expect(el.querySelector('h2')?.textContent).toContain('Лише для розробки');
    expect(el.textContent).toContain('dotnet user-jwts create');
    await expectNoAxeViolations(el);
  });

  it('signs in, loads the session and goes to the return URL', async () => {
    const { harness, el } = await open();
    await submit(harness, el, 'a.b.c');
    expect(auth.signIn).toHaveBeenCalledWith({ kind: 'dev-token', token: 'a.b.c' });
    expect(session.homeFor).toHaveBeenCalledWith('/conversations');
    expect(TestBed.inject(Router).url).toBe('/conversations');
  });

  it('reports a malformed token', async () => {
    auth.signIn.mockResolvedValue({ ok: false, reason: 'malformed' });
    const { harness, el } = await open();
    await submit(harness, el, 'nope');
    expect(el.querySelector('[data-testid="dev-token-error"]')?.textContent).toContain(
      'не схоже на токен',
    );
    expect(session.load).not.toHaveBeenCalled();
  });

  it('reports a token the API rejected', async () => {
    session.load.mockResolvedValue('signed-out');
    const { harness, el } = await open();
    await submit(harness, el, 'a.b.c');
    expect(el.querySelector('[data-testid="dev-token-error"]')?.textContent).toContain(
      'Токен не прийнято',
    );
    expect(TestBed.inject(Router).url).toContain('/sign-in');
  });
});
