import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthProvider } from '@core/auth/auth-provider';
import { safeReturnUrl } from '@core/auth/return-url';
import { SessionService } from '@core/session/session.service';

/**
 * No sign-in → the sign-in page, remembering where the user was going (FR-018, FR-019), with
 * the session-ended notice when the API ended the sign-in (FR-020).
 */
export const signedInGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthProvider).session()) {
    return true;
  }
  const returnUrl = safeReturnUrl(state.url);
  const reason = inject(SessionService).sessionEnded() ? 'expired' : null;
  return inject(Router).createUrlTree(['/sign-in'], {
    queryParams: { ...(returnUrl ? { returnUrl } : {}), ...(reason ? { reason } : {}) },
  });
};
