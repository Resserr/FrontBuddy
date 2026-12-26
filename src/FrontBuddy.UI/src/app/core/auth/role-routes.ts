import { inject } from '@angular/core';
import { CanMatchFn, LoadChildren, Routes } from '@angular/router';
import { MembershipRole } from '@core/shell/shell-state.model';
import { SessionService } from '@core/session/session.service';
import { NoAccessPageComponent } from './no-access-page.component';

/**
 * Matches only when the selected clinic's role is allowed. Waits for the session first:
 * `canMatch` runs while matching, before the shell's `canActivate` guards (analysis I1).
 */
export function roleGuard(allowed: readonly MembershipRole[]): CanMatchFn {
  return async () => {
    const session = inject(SessionService);
    await session.load();
    const role = session.role();
    return role !== null && allowed.includes(role);
  };
}

/**
 * The real area for allowed roles, then a fallback on the same path that shows "No access"
 * without changing the URL (FR-014, FR-024). The API remains the real check.
 */
export function roleRoutes(
  path: string,
  allowed: readonly MembershipRole[],
  loadChildren: LoadChildren,
): Routes {
  return [
    { path, canMatch: [roleGuard(allowed)], loadChildren },
    {
      path,
      title: 'states.noAccess.title',
      children: [{ path: '**', component: NoAccessPageComponent }],
    },
  ];
}
