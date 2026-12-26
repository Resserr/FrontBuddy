import { Routes } from '@angular/router';
import { accountStateGuard } from '@core/auth/guards/account-state.guard';
import { pickerGuard } from '@core/auth/guards/picker.guard';
import { signedInGuard } from '@core/auth/guards/signed-in.guard';
import { signedOutGuard } from '@core/auth/guards/signed-out.guard';
import { ACCOUNT_STATES } from '@core/session/session.service';

const STATE_TITLES: Record<(typeof ACCOUNT_STATES)[number], string> = {
  'no-clinics': 'states.noClinics.title',
  inactive: 'states.inactive.title',
  unlinked: 'states.unlinked.title',
  unavailable: 'states.unavailable.title',
};

/*
 * Sign-in, clinic picker and account states (specs/002-web-signin-clinic-picker/contracts/routes.md).
 * Mounted at their own paths in app.routes.ts: an empty-path parent with lazy children would
 * also match `/` and render nothing.
 */

export const SIGN_IN_ROUTES: Routes = [
  {
    path: '',
    title: 'auth.title',
    canActivate: [signedOutGuard],
    loadComponent: () =>
      import('./pages/sign-in-page.component').then((m) => m.SignInPageComponent),
  },
];

export const CLINICS_ROUTES: Routes = [
  {
    path: '',
    title: 'clinics.title',
    canActivate: [signedInGuard, pickerGuard],
    loadComponent: () =>
      import('./pages/clinic-picker-page.component').then((m) => m.ClinicPickerPageComponent),
  },
];

export const ACCOUNT_ROUTES: Routes = [
  ...ACCOUNT_STATES.map((state) => ({
    path: state,
    title: STATE_TITLES[state],
    data: { state },
    canActivate: [signedInGuard, accountStateGuard],
    loadComponent: () =>
      import('./pages/account-state-page.component').then((m) => m.AccountStatePageComponent),
  })),
];
