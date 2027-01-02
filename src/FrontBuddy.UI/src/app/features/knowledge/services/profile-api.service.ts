import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ClinicProfile, ProfileForm } from '../models/profile.model';
import { LoadResult, SaveResult } from '../models/save-result.model';
import { toSaveFailure } from './knowledge-http';

const URL = '/api/v1/knowledge/profile';

/** Clinic profile API. The clinic is sent only in the X-Clinic-Id header (clinic interceptor). */
@Service()
export class ProfileApiService {
  private readonly http = inject(HttpClient);

  async get(): Promise<LoadResult<ClinicProfile>> {
    try {
      return { kind: 'ok', value: await firstValueFrom(this.http.get<ClinicProfile>(URL)) };
    } catch {
      return { kind: 'failed' };
    }
  }

  async save(form: ProfileForm, version: string | null): Promise<SaveResult<ClinicProfile>> {
    try {
      const value = await firstValueFrom(this.http.put<ClinicProfile>(URL, { ...form, version }));
      return { kind: 'ok', value };
    } catch (error) {
      return toSaveFailure(error);
    }
  }
}
