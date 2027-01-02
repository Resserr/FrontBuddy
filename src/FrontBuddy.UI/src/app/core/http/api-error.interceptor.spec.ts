import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { PageAccessService } from '@core/session/page-access.service';
import { SessionService } from '@core/session/session.service';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { apiErrorInterceptor } from './api-error.interceptor';
import { NO_CLINIC } from './http-context';

@Component({ template: '' })
class EmptyPage {}

describe('apiErrorInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let session: { expired: ReturnType<typeof vi.fn>; clinicLost: ReturnType<typeof vi.fn> };
  let pageAccess: PageAccessService;
  let messages: MessageService;

  beforeEach(async () => {
    session = { expired: vi.fn(), clinicLost: vi.fn().mockResolvedValue(undefined) };
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', component: EmptyPage }]),
        MessageService,
        { provide: SessionService, useValue: session },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    pageAccess = TestBed.inject(PageAccessService);
    messages = TestBed.inject(MessageService);
    await TestBed.inject(Router).navigateByUrl('/conversations');
  });

  afterEach(() => controller.verify());

  function fail(status: number, body: object | null, context?: HttpContext) {
    const error = vi.fn();
    http.get('/api/v1/x', { context }).subscribe({ error });
    controller.expectOne('/api/v1/x').flush(body, { status, statusText: 'x' });
    return error;
  }

  it('ends the session on 401 and goes to sign-in with the notice and return URL', async () => {
    const error = fail(401, null);
    await TestBed.inject(Router).navigated;
    await new Promise((r) => setTimeout(r));
    expect(session.expired).toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe('/sign-in?reason=expired&returnUrl=%2Fconversations');
    expect(error).toHaveBeenCalled();
  });

  it('reports a lost clinic on 403 Tenant.ClinicNotAccessible', () => {
    fail(403, { code: 'Tenant.ClinicNotAccessible' });
    expect(session.clinicLost).toHaveBeenCalled();
    expect(pageAccess.denied()).toBe(false);
  });

  it('shows "No access" for any other 403', () => {
    fail(403, { code: 'Something.Else' });
    expect(pageAccess.denied()).toBe(true);
    expect(session.clinicLost).not.toHaveBeenCalled();
  });

  it('shows "No access" for 403 Membership.PermissionDenied without dropping the clinic', () => {
    fail(403, { code: 'Membership.PermissionDenied' });
    expect(pageAccess.denied()).toBe(true);
    expect(session.clinicLost).not.toHaveBeenCalled();
  });

  it('shows a generic error for an invalid clinic header', () => {
    const add = vi.spyOn(messages, 'add');
    fail(400, { code: 'Tenant.ClinicHeaderInvalid' });
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
  });

  it('leaves the /me call (NO_CLINIC) to MeApi', () => {
    fail(401, null, new HttpContext().set(NO_CLINIC, true));
    expect(session.expired).not.toHaveBeenCalled();
  });

  it('ignores other origins', () => {
    const error = vi.fn();
    http.get('https://example.com/api/v1/x').subscribe({ error });
    controller
      .expectOne('https://example.com/api/v1/x')
      .flush(null, { status: 401, statusText: 'x' });
    expect(session.expired).not.toHaveBeenCalled();
  });
});
