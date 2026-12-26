import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NO_CLINIC } from '@core/http/http-context';
import { PROBLEM_CODES, readProblemCode } from '@core/http/problem-details';
import { CurrentUser, mapMeResponse } from './current-user.model';

export type MeResult =
  | { kind: 'ok'; user: CurrentUser }
  | { kind: 'unauthenticated' }
  | { kind: 'inactive' }
  | { kind: 'unlinked' }
  | { kind: 'unavailable' };

/** `GET /api/v1/me`, mapped per specs/002-web-signin-clinic-picker/contracts/api-usage.md. */
@Service()
export class MeApi {
  private readonly http = inject(HttpClient);

  async get(): Promise<MeResult> {
    try {
      const body = await firstValueFrom(
        this.http.get<unknown>('/api/v1/me', { context: new HttpContext().set(NO_CLINIC, true) }),
      );
      const user = mapMeResponse(body);
      return user ? { kind: 'ok', user } : { kind: 'unavailable' };
    } catch (error) {
      if (!(error instanceof HttpErrorResponse)) {
        return { kind: 'unavailable' };
      }
      const code = readProblemCode(error);
      if (error.status === 401) {
        return { kind: 'unauthenticated' };
      }
      if (error.status === 403 && code === PROBLEM_CODES.userNotActive) {
        return { kind: 'inactive' };
      }
      if (error.status === 409 && code === PROBLEM_CODES.emailInUse) {
        return { kind: 'unlinked' };
      }
      return { kind: 'unavailable' };
    }
  }
}
