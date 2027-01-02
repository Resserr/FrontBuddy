import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OpeningHoursApiService } from './opening-hours-api.service';

const INPUT = { date: '2027-12-25', name: 'Різдво', closed: true, intervals: [] };

describe('OpeningHoursApiService', () => {
  let api: OpeningHoursApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(OpeningHoursApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the hours', async () => {
    const promise = api.get();
    http
      .expectOne('/api/v1/knowledge/hours')
      .flush({ timeZone: 'Europe/Kyiv', weekly: null, exceptions: [] });
    expect((await promise).kind).toBe('ok');
  });

  it('saves the week with its version', async () => {
    const promise = api.saveWeekly([], 'v1');
    const request = http.expectOne('/api/v1/knowledge/hours/weekly');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ days: [], version: 'v1' });
    request.flush({ code: 'Knowledge.VersionConflict' }, { status: 409, statusText: 'x' });
    expect(await promise).toEqual({ kind: 'conflict' });
  });

  it('creates an exception and maps a duplicate date', async () => {
    const promise = api.createException(INPUT);
    const request = http.expectOne('/api/v1/knowledge/hours/exceptions');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(INPUT);
    request.flush({ code: 'ScheduleException.DuplicateDate' }, { status: 409, statusText: 'x' });
    expect(await promise).toEqual({ kind: 'duplicate-date' });
  });

  it('updates an exception with its version', async () => {
    const promise = api.updateException('e1', INPUT, 'v2');
    const request = http.expectOne('/api/v1/knowledge/hours/exceptions/e1');
    expect(request.request.body).toEqual({ ...INPUT, version: 'v2' });
    request.flush({ code: 'ScheduleException.NotFound' }, { status: 404, statusText: 'x' });
    expect(await promise).toEqual({ kind: 'not-found' });
  });

  it('deletes with the version in the query only', async () => {
    const promise = api.deleteException('e1', 'v+3');
    const request = http.expectOne((r) => r.url === '/api/v1/knowledge/hours/exceptions/e1');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.params.get('version')).toBe('v+3');
    expect(request.request.params.keys()).toEqual(['version']);
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(await promise).toEqual({ kind: 'ok', value: null });
  });
});
