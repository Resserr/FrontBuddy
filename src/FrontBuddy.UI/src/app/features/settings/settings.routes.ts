import { Routes } from '@angular/router';

export default [
  { path: '', pathMatch: 'full', redirectTo: 'telegram' },
  {
    path: 'telegram',
    title: 'pages.telegram.title',
    loadComponent: () =>
      import('./pages/telegram-page.component').then((m) => m.TelegramPageComponent),
  },
  {
    path: 'languages',
    title: 'pages.languages.title',
    loadComponent: () =>
      import('./pages/languages-page.component').then((m) => m.LanguagesPageComponent),
  },
] satisfies Routes;
