import { Routes } from '@angular/router';
import { unsavedChangesGuard } from './guards/unsaved-changes.guard';
import { KnowledgePageComponent } from './pages/knowledge-page.component';

/** Knowledge: header + two tabs (contracts/ui-routes.md). Only Profile and Hours exist so far. */
export default [
  {
    path: '',
    component: KnowledgePageComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'profile' },
      {
        path: 'profile',
        title: 'knowledge.tabs.profile',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./pages/profile-tab.component').then((m) => m.ProfileTabComponent),
      },
      {
        path: 'hours',
        title: 'knowledge.tabs.hours',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./pages/hours-tab.component').then((m) => m.HoursTabComponent),
      },
    ],
  },
] satisfies Routes;
