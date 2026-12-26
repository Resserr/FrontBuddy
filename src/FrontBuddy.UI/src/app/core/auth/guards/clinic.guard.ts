import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { safeReturnUrl } from '@core/auth/return-url';
import { SessionService } from '@core/session/session.service';

/**
 * Work pages need a selected clinic in this tab; otherwise the picker (FR-018). Waits for the
 * session (deduplicated) because Angular starts a route's guards at the same time.
 */
export const clinicGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const status = await session.load();
  if (status !== 'ready' || session.selectedClinicId()) {
    return true; // sessionGuard handles non-ready statuses
  }
  const returnUrl = safeReturnUrl(state.url);
  return router.createUrlTree(['/clinics'], { queryParams: returnUrl ? { returnUrl } : {} });
};
