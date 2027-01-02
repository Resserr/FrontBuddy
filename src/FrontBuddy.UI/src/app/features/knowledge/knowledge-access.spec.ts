import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { roleRoutes } from '@core/auth/role-routes';
import { SessionService } from '@core/session/session.service';
import { MembershipRole } from '@core/shell/shell-state.model';
import { ShellStateService } from '@core/shell/shell-state.service';
import { getTranslocoTestingModule } from '@testing/transloco-testing';

/** Receptionists and Viewers get "No access" on the Knowledge pages, without any knowledge request (FR-024). */
describe('Knowledge access by role', () => {
  function configure(role: MembershipRole) {
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG({ theme: 'none' }),
        MessageService,
        provideRouter(
          roleRoutes('knowledge', ['owner', 'administrator'], () => import('./knowledge.routes')),
        ),
        {
          provide: SessionService,
          useValue: {
            load: vi.fn().mockResolvedValue('ready'),
            role: signal(role),
            reload: vi.fn(),
          },
        },
      ],
    });
    TestBed.inject(ShellStateService).role.set(role);
  }

  it.each(['receptionist', 'viewer'] as const)(
    'shows No access to %s on both tabs and calls no knowledge API',
    async (role) => {
      configure(role);
      const http = TestBed.inject(HttpTestingController);

      const harness = await RouterTestingHarness.create();
      for (const url of ['/knowledge/profile', '/knowledge/hours']) {
        await harness.navigateByUrl(url);
        const el = harness.routeNativeElement as HTMLElement;
        expect(el.querySelector('[data-testid="no-access-title"]')?.textContent).toContain(
          'Цей розділ для власника й адміністратора',
        );
        expect(TestBed.inject(Router).url).toBe(url);
      }

      http.expectNone((request) => request.url.startsWith('/api/v1/knowledge'));
      http.verify();
    },
  );

  it('loads the profile for an owner', async () => {
    configure('owner');
    const http = TestBed.inject(HttpTestingController);

    await RouterTestingHarness.create('/knowledge/profile');

    http.expectOne('/api/v1/knowledge/profile');
  });
});
