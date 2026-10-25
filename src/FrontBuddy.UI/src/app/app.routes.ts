import { Routes } from '@angular/router';
import { ShellComponent } from '@core/layout/shell/shell.component';

export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'bookings' },
      { path: 'bookings', loadChildren: () => import('./features/bookings/bookings.routes') },
      {
        path: 'conversations',
        loadChildren: () => import('./features/conversations/conversations.routes'),
      },
      { path: 'knowledge', loadChildren: () => import('./features/knowledge/knowledge.routes') },
      { path: 'settings', loadChildren: () => import('./features/settings/settings.routes') },
      { path: 'staff', loadChildren: () => import('./features/staff/staff.routes') },
    ],
  },
  { path: '**', redirectTo: 'bookings' },
];
