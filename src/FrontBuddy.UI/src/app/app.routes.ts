import { Routes } from '@angular/router';
import { clinicGuard } from '@core/auth/guards/clinic.guard';
import { sessionGuard } from '@core/auth/guards/session.guard';
import { signedInGuard } from '@core/auth/guards/signed-in.guard';
import { roleRoutes } from '@core/auth/role-routes';

/** Setup areas: Owner and Administrator only (permission matrix, docs/product.md). */
const SETUP_ROLES = ['owner', 'administrator'] as const;

export const routes: Routes = [
  // sign-in, clinic picker and account states (contracts/routes.md)
  {
    path: 'sign-in',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.SIGN_IN_ROUTES),
  },
  {
    path: 'clinics',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.CLINICS_ROUTES),
  },
  {
    path: 'account',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.ACCOUNT_ROUTES),
  },
  {
    path: '',
    loadComponent: () => import('@core/layout/shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [signedInGuard, sessionGuard, clinicGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'bookings' },
      { path: 'bookings', loadChildren: () => import('./features/bookings/bookings.routes') },
      {
        path: 'conversations',
        loadChildren: () => import('./features/conversations/conversations.routes'),
      },
      ...roleRoutes(
        'knowledge',
        SETUP_ROLES,
        () => import('./features/knowledge/knowledge.routes'),
      ),
      ...roleRoutes('settings', SETUP_ROLES, () => import('./features/settings/settings.routes')),
      ...roleRoutes('staff', SETUP_ROLES, () => import('./features/staff/staff.routes')),
    ],
  },
  { path: '**', redirectTo: 'bookings' },
];
