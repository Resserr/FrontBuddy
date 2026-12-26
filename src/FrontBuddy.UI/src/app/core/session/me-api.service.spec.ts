import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NO_CLINIC } from '@core/http/http-context';
import { MeApi, MeResult } from './me-api.service';

const body = {
  id: 'u1',
  email: 'a@b.c',
  displayName: 'Dev Admin',
  platformRole: 'None',
  memberships: [{ tenantId: 'c1', tenantName: 'Clinic', role: 'Owner' }],
};

describe('MeApi', () => {
  let api: MeApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(MeApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function respond(
    flush: (req: ReturnType<HttpTestingController['expectOne']>) => void,
  ): Promise<MeResult> {
    const result = api.get();
    const req = http.expectOne('/api/v1/me');
    expect(req.request.context.get(NO_CLINIC)).toBe(true);
    flush(req);
    return result;
  }

  it('maps 200 to ok', async () => {
    const result = await respond((r) => r.flush(body));
    expect(result.kind).toBe('ok');
  });

  it('maps an unexpected 200 body to unavailable', async () => {
    expect((await respond((r) => r.flush({ nope: true }))).kind).toBe('unavailable');
  });

  it.each([
    [401, null, 'unauthenticated'],
    [403, { code: 'User.NotActive' }, 'inactive'],
    [409, { code: 'User.EmailInUse' }, 'unlinked'],
    [403, { code: 'Something.Else' }, 'unavailable'],
    [500, null, 'unavailable'],
    [503, null, 'unavailable'],
  ] as const)('maps %s %o to %s', async (status, error, kind) => {
    const result = await respond((r) => r.flush(error, { status, statusText: 'x' }));
    expect(result.kind).toBe(kind);
  });

  it('maps a network error to unavailable', async () => {
    const result = await respond((r) => r.error(new ProgressEvent('error')));
    expect(result.kind).toBe('unavailable');
  });
});
