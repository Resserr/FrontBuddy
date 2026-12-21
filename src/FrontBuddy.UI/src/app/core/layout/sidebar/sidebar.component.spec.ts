import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { providePrimeNG } from 'primeng/config';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ShellStateService } from '@core/shell/shell-state.service';
import { SidebarComponent } from './sidebar.component';

@Component({ template: '' })
class EmptyPage {}

describe('SidebarComponent', () => {
  let state: ShellStateService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SidebarComponent, getTranslocoTestingModule()],
      providers: [
        provideRouter([{ path: '**', component: EmptyPage }]),
        providePrimeNG({ theme: 'none' }),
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

  it('renders the six nav links with their routes', () => {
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
    expect(q(el, 'clinic-switcher')?.textContent).toContain('City · Власник');
  });

  it('switches between the test-mode and live cards', () => {
    const fixture = render();
    const el: HTMLElement = fixture.nativeElement;
    expect(q(el, 'bot-test')).not.toBeNull();
    expect(q(el, 'bot-live')).toBeNull();

    state.botMode.set('live');
    fixture.detectChanges();
    expect(q(el, 'bot-test')).toBeNull();
    expect(q(el, 'bot-live')?.textContent).toContain('Бот у Live');
  });
});
