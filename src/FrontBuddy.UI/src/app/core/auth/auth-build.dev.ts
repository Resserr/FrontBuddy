import { Provider, Type } from '@angular/core';
import { AuthProvider } from './auth-provider';
import { DevSignInPanelComponent } from './dev/dev-sign-in-panel.component.dev';
import { DevTokenAuthProvider } from './dev/dev-token-auth-provider.dev';

/* DEVELOPMENT build only (angular.json fileReplacements swaps it for auth-build.ts). */

export function provideAuth(): Provider[] {
  return [{ provide: AuthProvider, useExisting: DevTokenAuthProvider }];
}

export const DEV_SIGN_IN_PANEL: Type<unknown> | null = DevSignInPanelComponent;
