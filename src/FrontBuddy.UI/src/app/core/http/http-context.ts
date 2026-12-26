import { HttpContextToken } from '@angular/common/http';

/** Set on requests that must not carry `X-Clinic-Id` (the `/me` call). */
export const NO_CLINIC = new HttpContextToken<boolean>(() => false);

/** True for same-origin FrontBuddy API URLs: the only ones that get the token and clinic. */
export function isApiUrl(url: string): boolean {
  return url.startsWith('/api/');
}
