import { Routes } from '@angular/router';

export default [
  {
    path: '',
    title: 'pages.staff.title',
    loadComponent: () => import('./pages/staff-page.component').then((m) => m.StaffPageComponent),
  },
] satisfies Routes;
