import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { safeReturnUrl } from '@core/auth/return-url';
import { isAccountState, SessionService } from '@core/session/session.service';

/**
 * Loads "who am I" and sends each non-ready status to its page. A kept sign-in that the API
 * rejects lands on sign-in with the session-ended notice (FR-020).
 */
export const sessionGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const status = await session.load();
  const returnUrl = safeReturnUrl(state.url);
  const queryParams = returnUrl ? { returnUrl } : {};
  if (status === 'ready') {
    return true;
  }
  if (isAccountState(status)) {
    return router.createUrlTree(['/account', status], { queryParams });
  }
  return router.createUrlTree(['/sign-in'], { queryParams: { ...queryParams, reason: 'expired' } });
};
