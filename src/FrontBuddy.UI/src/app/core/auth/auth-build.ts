import { Provider, Type } from '@angular/core';
import { AuthProvider } from './auth-provider';
import { UnavailableAuthProvider } from './unavailable-auth-provider';

/*
 * PRODUCTION build. Development builds swap this file for `auth-build.dev.ts`
 * (angular.json `fileReplacements`), so the developer sign-in never ships.
 * Entra External ID later replaces UnavailableAuthProvider here.
 */

export function provideAuth(): Provider[] {
  return [{ provide: AuthProvider, useExisting: UnavailableAuthProvider }];
}

/** The developer-only sign-in panel; absent in production. */
export const DEV_SIGN_IN_PANEL: Type<unknown> | null = null;
