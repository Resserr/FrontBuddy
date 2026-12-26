import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from '@core/session/session.service';

/**
 * The picker is for users with two or more clinics. One clinic → select it and go on;
 * a non-ready status → its own page.
 */
export const pickerGuard: CanActivateFn = async (route) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const returnUrl = route.queryParamMap.get('returnUrl');
  const status = await session.load();
  if (status !== 'ready') {
    return router.parseUrl(session.homeFor(returnUrl));
  }
  const memberships = session.memberships();
  if (memberships.length === 1) {
    session.selectClinic(memberships[0].tenantId);
    return router.parseUrl(session.homeFor(returnUrl));
  }
  return true;
};
