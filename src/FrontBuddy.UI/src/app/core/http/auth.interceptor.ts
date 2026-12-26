import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthProvider } from '@core/auth/auth-provider';
import { isApiUrl } from './http-context';

/** Adds the bearer token to FrontBuddy API calls only (FR-016, FR-017). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = isApiUrl(req.url) ? inject(AuthProvider).accessToken() : null;
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
