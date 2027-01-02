import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DaySchedule,
  ExceptionInput,
  OpeningHours,
  ScheduleException,
  WeeklySchedule,
} from '../models/opening-hours.model';
import { LoadResult, SaveResult } from '../models/save-result.model';
import { toSaveFailure } from './knowledge-http';

const URL = '/api/v1/knowledge/hours';

/** Opening hours API. The clinic is sent only in the X-Clinic-Id header (clinic interceptor). */
@Service()
export class OpeningHoursApiService {
  private readonly http = inject(HttpClient);

  async get(): Promise<LoadResult<OpeningHours>> {
    try {
      return { kind: 'ok', value: await firstValueFrom(this.http.get<OpeningHours>(URL)) };
    } catch {
      return { kind: 'failed' };
    }
  }

  async saveWeekly(
    days: readonly DaySchedule[],
    version: string | null,
  ): Promise<SaveResult<WeeklySchedule>> {
    try {
      const value = await firstValueFrom(
        this.http.put<WeeklySchedule>(`${URL}/weekly`, { days, version }),
      );
      return { kind: 'ok', value };
    } catch (error) {
      return toSaveFailure(error);
    }
  }

  async createException(input: ExceptionInput): Promise<SaveResult<ScheduleException>> {
    try {
      const value = await firstValueFrom(
        this.http.post<ScheduleException>(`${URL}/exceptions`, input),
      );
      return { kind: 'ok', value };
    } catch (error) {
      return toSaveFailure(error);
    }
  }

  async updateException(
    id: string,
    input: ExceptionInput,
    version: string | null,
  ): Promise<SaveResult<ScheduleException>> {
    try {
      const value = await firstValueFrom(
        this.http.put<ScheduleException>(`${URL}/exceptions/${encodeURIComponent(id)}`, {
          ...input,
          version,
        }),
      );
      return { kind: 'ok', value };
    } catch (error) {
      return toSaveFailure(error);
    }
  }

  /** The query carries only the version, never tenant data. */
  async deleteException(id: string, version: string | null): Promise<SaveResult<null>> {
    try {
      await firstValueFrom(
        this.http.delete<void>(`${URL}/exceptions/${encodeURIComponent(id)}`, {
          params: version ? { version } : {},
        }),
      );
      return { kind: 'ok', value: null };
    } catch (error) {
      return toSaveFailure(error);
    }
  }
}
