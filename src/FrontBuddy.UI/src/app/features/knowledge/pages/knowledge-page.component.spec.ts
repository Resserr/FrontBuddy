import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { providePrimeNG } from 'primeng/config';
import { expectNoAxeViolations } from '@testing/axe';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { KnowledgeStateService } from '../services/knowledge-state.service';
import { KnowledgePageComponent } from './knowledge-page.component';

@Component({ selector: 'app-test-tab', template: '<p>tab</p>' })
class TestTab {
  readonly state = inject(KnowledgeStateService);
}

describe('KnowledgePageComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        providePrimeNG({ theme: 'none' }),
        provideRouter([
          {
            path: 'knowledge',
            component: KnowledgePageComponent,
            children: [
              { path: 'profile', component: TestTab },
              { path: 'hours', component: TestTab },
            ],
          },
        ]),
      ],
    });
  });

  it('shows the heading and only the Profile and Hours tabs, without counts', async () => {
    const harness = await RouterTestingHarness.create('/knowledge/profile');
    const el = harness.routeNativeElement as HTMLElement;

    expect(el.querySelector('h1')?.textContent).toContain('Знання');
    const tabs = Array.from(el.querySelectorAll('nav a'));
    expect(tabs.map((a) => a.textContent?.trim())).toEqual(['Профіль клініки', 'Години роботи']);
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
    expect(tabs[1].getAttribute('aria-current')).toBeNull();
    await expectNoAxeViolations(el);
  });

  it('marks the Hours tab when it is open', async () => {
    const harness = await RouterTestingHarness.create('/knowledge/hours');
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="tab-hours"]')?.getAttribute('aria-current')).toBe(
      'page',
    );
    expect(TestBed.inject(Router).url).toBe('/knowledge/hours');
  });

  it('shows "Saved" only after a save time is known', async () => {
    const harness = await RouterTestingHarness.create('/knowledge/profile');
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="saved-indicator"]')).toBeNull();

    const tab = harness.fixture.debugElement.query((d) => d.componentInstance instanceof TestTab);
    (tab.componentInstance as TestTab).state.lastSavedUtc.set(new Date().toISOString());
    harness.detectChanges();

    expect(el.querySelector('[data-testid="saved-indicator"]')?.textContent).toContain('Збережено');
  });
});
