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
} as const;
