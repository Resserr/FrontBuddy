import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SessionService } from '@core/session/session.service';
import { isApiUrl, NO_CLINIC } from './http-context';

/**
 * Adds the tab's selected clinic as `X-Clinic-Id` to FrontBuddy API calls (FR-016). The id
 * is never put in a body or query string; the server verifies it against the memberships.
 */
export const clinicInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url) || req.context.get(NO_CLINIC)) {
    return next(req);
  }
  const clinicId = inject(SessionService).selectedClinicId();
  return next(clinicId ? req.clone({ setHeaders: { 'X-Clinic-Id': clinicId } }) : req);
};
