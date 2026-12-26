import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { SessionService } from '@core/session/session.service';
import { ShellStateService } from '@core/shell/shell-state.service';
import { fakeSession } from '@testing/fake-session';
import { TopbarComponent } from './topbar.component';

describe('TopbarComponent', () => {
  let state: ShellStateService;
  let session: ReturnType<typeof fakeSession>;

  beforeEach(() => {
    session = fakeSession();
    TestBed.configureTestingModule({
      imports: [TopbarComponent, getTranslocoTestingModule()],
      providers: [
        provideRouter([]),
        providePrimeNG({ theme: 'none' }),
        { provide: SessionService, useValue: session },
      ],
    });
    state = TestBed.inject(ShellStateService);
  });

  function render() {
    const fixture = TestBed.createComponent(TopbarComponent);
    fixture.detectChanges();
    return fixture;
  }

  const q = (el: HTMLElement, testId: string) => el.querySelector(`[data-testid="${testId}"]`);

  it.each([
    ['connected', 'Оновлюється наживо'],
    ['reconnecting', 'Перепідключаємось…'],
    ['disconnected', 'Немає звʼязку'],
  ] as const)('shows the %s connection label', (conn, label) => {
    state.connection.set(conn);
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'connection')?.textContent?.trim()).toBe(label);
  });

  it('hides the account menu and bell count with neutral defaults', () => {
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'account')).toBeNull();
    expect(q(el, 'bell')?.getAttribute('aria-label')).toBe('Сповіщення');
    expect(el.querySelector('p-overlaybadge')).toBeNull();
  });

  it('shows the user, role and bell count when known', () => {
    state.user.set({ name: 'Test User', initials: 'TU', isPlatformAdmin: false });
    state.role.set('receptionist');
    state.notificationCount.set(4);
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'account')?.textContent).toContain('Test User');
    expect(q(el, 'account')?.textContent).toContain('Рецепція');
    expect(q(el, 'bell')?.getAttribute('aria-label')).toBe('Сповіщення: 4 нових');
  });

  it('hides the connection label and bot pill until they are known', () => {
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'connection')).toBeNull();
    expect(q(el, 'bot-mode')).toBeNull();
  });

  it('shows the bot mode pill', () => {
    state.botMode.set('test');
    const fixture = render();
    const el: HTMLElement = fixture.nativeElement;
    expect(q(el, 'bot-mode')?.textContent).toContain('Тестовий режим');
    state.botMode.set('live');
    fixture.detectChanges();
    expect(q(el, 'bot-mode')?.textContent).toContain('Live');
  });

  it('signs out from the account menu', async () => {
    state.user.set({ name: 'Test User', initials: 'TU', isPlatformAdmin: false });
    const fixture = render();
    const el: HTMLElement = fixture.nativeElement;
    (q(el, 'account') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    const item = Array.from(document.querySelectorAll<HTMLElement>('.p-menu-item-link')).find((a) =>
      a.textContent?.includes('Вийти'),
    );
    expect(item).toBeDefined();
    item?.click();
    expect(session.signOut).toHaveBeenCalled();
  });

  it('shows a skeleton instead of the account while the session loads', () => {
    state.user.set({ name: 'Test User', initials: 'TU', isPlatformAdmin: false });
    session.status.set('loading');
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'account-skeleton')).not.toBeNull();
    expect(q(el, 'account')).toBeNull();
  });
});
