import { HttpErrorResponse } from '@angular/common/http';
import { PROBLEM_CODES, readFieldErrors, readProblemCode } from '@core/http/problem-details';
import { SaveResult } from '../models/save-result.model';

/** Maps a failed knowledge save to a `SaveResult`. 401/403 are also handled by the global interceptor. */
export function toSaveFailure<T>(error: unknown): SaveResult<T> {
  if (!(error instanceof HttpErrorResponse)) {
    return { kind: 'failed' };
  }
  const code = readProblemCode(error);
  if (error.status === 400 && code === PROBLEM_CODES.validationFailed) {
    return { kind: 'validation', errors: readFieldErrors(error) };
  }
  if (error.status === 409 && code === PROBLEM_CODES.duplicateDate) {
    return { kind: 'duplicate-date' };
  }
  if (error.status === 409) {
    return { kind: 'conflict' };
  }
  if (error.status === 404) {
    return { kind: 'not-found' };
  }
  return { kind: 'failed' };
}
