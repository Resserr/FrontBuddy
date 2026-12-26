import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { AuthProvider } from '@core/auth/auth-provider';
import { safeReturnUrl } from '@core/auth/return-url';

/** An already signed-in user visiting the sign-in page goes to the app. */
export const signedOutGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  if (!inject(AuthProvider).session()) {
    return true;
  }
  return inject(Router).parseUrl(safeReturnUrl(route.queryParamMap.get('returnUrl')) ?? '/');
};
