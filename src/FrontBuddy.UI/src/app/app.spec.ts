import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { providePrimeNG } from 'primeng/config';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App, getTranslocoTestingModule()],
      providers: [provideRouter(routes), providePrimeNG({ theme: 'none' })],
    });
  });

  it('creates the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('redirects / to /bookings inside the shell', async () => {
    const harness = await RouterTestingHarness.create('/');
    expect(TestBed.inject(Router).url).toBe('/bookings');
    expect(harness.routeNativeElement?.querySelector('app-sidebar')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Вхідні запити');
  });

  it('redirects /settings to /settings/telegram', async () => {
    await RouterTestingHarness.create('/settings');
    expect(TestBed.inject(Router).url).toBe('/settings/telegram');
  });

  it('redirects unknown paths to /bookings', async () => {
    await RouterTestingHarness.create('/nope');
    expect(TestBed.inject(Router).url).toBe('/bookings');
  });
});
