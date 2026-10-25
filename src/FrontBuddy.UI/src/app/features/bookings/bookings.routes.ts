import { Routes } from '@angular/router';

export default [
  {
    path: '',
    title: 'pages.bookings.title',
    loadComponent: () =>
      import('./pages/bookings-page.component').then((m) => m.BookingsPageComponent),
  },
] satisfies Routes;
