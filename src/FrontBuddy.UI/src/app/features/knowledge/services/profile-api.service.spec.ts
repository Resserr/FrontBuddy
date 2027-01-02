import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ClinicProfile, ProfileForm } from '../models/profile.model';
import { ProfileApiService } from './profile-api.service';

const FORM: ProfileForm = {
  clinicName: 'Clinic',
  city: 'Тернопіль',
  address: 'вул. Руська, 18',
  mapLink: '',
  receptionPhone: '+380352521470',
  secondPhone: '',
  emergencyNumber: '103',
  urgentMessage: 'Call us',
  privacyNoticeLink: '',
};

describe('ProfileApiService', () => {
  let api: ProfileApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ProfileApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the profile', async () => {
    const promise = api.get();
    http.expectOne('/api/v1/knowledge/profile').flush({ clinicName: 'Clinic' });
    expect(await promise).toEqual({ kind: 'ok', value: { clinicName: 'Clinic' } });
  });

  it('reports a failed load', async () => {
    const promise = api.get();
    http.expectOne('/api/v1/knowledge/profile').flush(null, { status: 503, statusText: 'x' });
    expect(await promise).toEqual({ kind: 'failed' });
  });

  it('saves the form with the version and no clinic id in the body', async () => {
    const promise = api.save(FORM, 'v1');
    const request = http.expectOne('/api/v1/knowledge/profile');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ ...FORM, version: 'v1' });
    expect(JSON.stringify(request.request.body)).not.toMatch(/tenant|clinicId/i);
    request.flush({ clinicName: 'Clinic', version: 'v2' } as ClinicProfile);
    expect(await promise).toEqual({ kind: 'ok', value: { clinicName: 'Clinic', version: 'v2' } });
  });

  it('maps validation errors', async () => {
    const promise = api.save(FORM, null);
    http
      .expectOne('/api/v1/knowledge/profile')
      .flush(
        { code: 'Validation.Failed', errors: [{ field: 'city', code: 'Field.Required' }] },
        { status: 400, statusText: 'x' },
      );
    expect(await promise).toEqual({
      kind: 'validation',
      errors: [{ field: 'city', code: 'Field.Required' }],
    });
  });

  it('maps a version conflict', async () => {
    const promise = api.save(FORM, 'v1');
    http
      .expectOne('/api/v1/knowledge/profile')
      .flush({ code: 'Knowledge.VersionConflict' }, { status: 409, statusText: 'x' });
    expect(await promise).toEqual({ kind: 'conflict' });
  });

  it.each([0, 500, 503])('maps status %s to failed', async (status) => {
    const promise = api.save(FORM, 'v1');
    http.expectOne('/api/v1/knowledge/profile').flush(null, { status, statusText: 'x' });
    expect(await promise).toEqual({ kind: 'failed' });
  });
});
