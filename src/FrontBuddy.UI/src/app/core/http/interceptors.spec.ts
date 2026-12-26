import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthProvider } from '@core/auth/auth-provider';
import { SessionService } from '@core/session/session.service';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { authInterceptor } from './auth.interceptor';
import { clinicInterceptor } from './clinic.interceptor';
import { NO_CLINIC } from './http-context';

describe('auth and clinic interceptors', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  const selected = signal<string | null>('c1');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, clinicInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthProvider, useValue: new FakeAuthProvider('tok') },
        { provide: SessionService, useValue: { selectedClinicId: selected } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    selected.set('c1');
  });

  afterEach(() => controller.verify());

  it('adds the token and clinic to API calls', () => {
    http.get('/api/v1/bookings').subscribe();
    const req = controller.expectOne('/api/v1/bookings');
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok');
    expect(req.request.headers.get('X-Clinic-Id')).toBe('c1');
    expect(req.request.params.keys()).toEqual([]);
    req.flush({});
  });

  it('does not add the clinic to requests marked NO_CLINIC (the /me call)', () => {
    http.get('/api/v1/me', { context: new HttpContext().set(NO_CLINIC, true) }).subscribe();
    const req = controller.expectOne('/api/v1/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok');
    expect(req.request.headers.has('X-Clinic-Id')).toBe(false);
    req.flush({});
  });

  it('adds no clinic when none is selected', () => {
    selected.set(null);
    http.get('/api/v1/x').subscribe();
    const req = controller.expectOne('/api/v1/x');
    expect(req.request.headers.has('X-Clinic-Id')).toBe(false);
    req.flush({});
  });

  it.each(['https://evil.example/api/v1/x', '//evil.example/api/x', 'i18n/uk.json', '/apix'])(
    'sends nothing to %s',
    (url) => {
      http.get(url).subscribe();
      const req = controller.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBe(false);
      expect(req.request.headers.has('X-Clinic-Id')).toBe(false);
      req.flush({});
    },
  );
});
