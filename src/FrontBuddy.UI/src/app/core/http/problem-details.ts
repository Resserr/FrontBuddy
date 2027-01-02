import { HttpErrorResponse } from '@angular/common/http';

/** Reads the `code` property of a ProblemDetails body, or null. Never logs the body. */
export function readProblemCode(error: HttpErrorResponse): string | null {
  const body: unknown = error.error;
  if (typeof body === 'object' && body !== null && 'code' in body) {
    const code = (body as { code: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

export const PROBLEM_CODES = {
  clinicNotAccessible: 'Tenant.ClinicNotAccessible',
  clinicHeaderInvalid: 'Tenant.ClinicHeaderInvalid',
  userNotActive: 'User.NotActive',
  emailInUse: 'User.EmailInUse',
  permissionDenied: 'Membership.PermissionDenied',
  validationFailed: 'Validation.Failed',
  versionConflict: 'Knowledge.VersionConflict',
  duplicateDate: 'ScheduleException.DuplicateDate',
  exceptionNotFound: 'ScheduleException.NotFound',
} as const;

/** One invalid field from a `Validation.Failed` ProblemDetails body. */
export interface FieldError {
  readonly field: string;
  readonly code: string;
}

/** Reads the `errors` list of a ProblemDetails body; `[]` for anything malformed. Never logs the body. */
export function readFieldErrors(error: HttpErrorResponse): FieldError[] {
  const body: unknown = error.error;
  if (typeof body !== 'object' || body === null || !('errors' in body)) {
    return [];
  }
  const errors = (body as { errors: unknown }).errors;
  if (!Array.isArray(errors)) {
    return [];
  }
  return errors.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) {
      return [];
    }
    const { field, code } = item as { field?: unknown; code?: unknown };
    return typeof field === 'string' && typeof code === 'string' ? [{ field, code }] : [];
  });
}
