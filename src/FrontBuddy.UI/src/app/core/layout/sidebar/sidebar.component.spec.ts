import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { providePrimeNG } from 'primeng/config';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { SessionService } from '@core/session/session.service';
import { ShellStateService } from '@core/shell/shell-state.service';
import { fakeSession } from '@testing/fake-session';
import { SidebarComponent } from './sidebar.component';

@Component({ template: '' })
class EmptyPage {}

describe('SidebarComponent', () => {
  let state: ShellStateService;
  let session: ReturnType<typeof fakeSession>;

  beforeEach(() => {
    session = fakeSession();
    TestBed.configureTestingModule({
      imports: [SidebarComponent, getTranslocoTestingModule()],
      providers: [
        provideRouter([{ path: '**', component: EmptyPage }]),
        providePrimeNG({ theme: 'none' }),
        { provide: SessionService, useValue: session },
      ],
    });
    state = TestBed.inject(ShellStateService);
  });

  function render() {
    const fixture = TestBed.createComponent(SidebarComponent);
    fixture.detectChanges();
    return fixture;
  }

  const q = (el: HTMLElement, testId: string) => el.querySelector(`[data-testid="${testId}"]`);

  it('renders the six nav links with their routes for an owner', () => {
    state.role.set('owner');
    const el: HTMLElement = render().nativeElement;
    const hrefs = Array.from(el.querySelectorAll('a.sb-nav')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      '/bookings',
      '/conversations',
      '/knowledge',
      '/settings/telegram',
      '/settings/languages',
      '/staff',
    ]);
  });

  it('marks the active link with aria-current="page"', async () => {
    state.role.set('administrator');
    const harness = await RouterTestingHarness.create('/settings/languages');
    const fixture = TestBed.createComponent(SidebarComponent);
    await harness.fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(q(el, 'nav-languages')?.getAttribute('aria-current')).toBe('page');
    expect(q(el, 'nav-inbox')?.getAttribute('aria-current')).toBeNull();
  });

  it('hides counts, urgent pulse and clinic switcher with neutral defaults', () => {
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'inbox-count')).toBeNull();
    expect(q(el, 'conversation-count')).toBeNull();
    expect(q(el, 'urgent-pulse')).toBeNull();
    expect(q(el, 'clinic-switcher')).toBeNull();
  });

  it('shows counts and urgent pulse when the state has them', () => {
    state.inboxCount.set(7);
    state.conversationCount.set(3);
    state.hasUrgent.set(true);
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'inbox-count')?.textContent).toContain('7');
    expect(q(el, 'conversation-count')?.textContent).toContain('3');
    expect(q(el, 'urgent-pulse')).not.toBeNull();
    expect(q(el, 'nav-inbox')?.textContent).toContain('Нові запити: 7');
  });

  it('shows the clinic with city and role', () => {
    state.clinic.set({ name: 'Clinic', city: 'City', initials: 'CL' });
    state.role.set('owner');
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'clinic-current')?.textContent).toContain('City · Власник');
  });

  it('shows only the role when the clinic has no city', () => {
    state.clinic.set({ name: 'Dev Clinic Ternopil', initials: 'DC' });
    state.role.set('owner');
    const el: HTMLElement = render().nativeElement;
    const meta = el.querySelector('.sb-clinic-meta')?.textContent?.trim();
    expect(meta).toBe('Власник');
  });

  it('hides the bot card until the bot mode is known', () => {
    const fixture = render();
    const el: HTMLElement = fixture.nativeElement;
    expect(q(el, 'bot-test')).toBeNull();
    expect(q(el, 'bot-live')).toBeNull();

    state.botMode.set('test');
    fixture.detectChanges();
    expect(q(el, 'bot-test')).not.toBeNull();

    state.botMode.set('live');
    fixture.detectChanges();
    expect(q(el, 'bot-test')).toBeNull();
    expect(q(el, 'bot-live')?.textContent).toContain('Бот у Live');
  });

  it.each(['receptionist', 'viewer', null] as const)('hides Setup for role %s', (role) => {
    state.role.set(role);
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'setup-nav')).toBeNull();
    expect(q(el, 'nav-inbox')).not.toBeNull();
  });

  it('offers "Switch clinic" only with two or more clinics', () => {
    state.clinic.set({ name: 'Dev Clinic Ternopil', initials: 'DC' });
    const fixture = render();
    const el: HTMLElement = fixture.nativeElement;
    expect(q(el, 'clinic-switcher')).toBeNull();
    expect(q(el, 'clinic-current')).not.toBeNull();

    session.hasMultipleClinics.set(true);
    fixture.detectChanges();
    expect(q(el, 'clinic-switcher')?.getAttribute('href')).toBe('/clinics');
    expect(q(el, 'clinic-switcher')?.textContent).toContain('Змінити клініку');
  });

  it('shows a skeleton while the session loads', () => {
    state.clinic.set({ name: 'X', initials: 'X' });
    session.status.set('loading');
    const el: HTMLElement = render().nativeElement;
    expect(q(el, 'clinic-skeleton')).not.toBeNull();
    expect(q(el, 'clinic-current')).toBeNull();
  });
});
