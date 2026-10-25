import { Routes } from '@angular/router';

export default [
  {
    path: '',
    title: 'pages.conversations.title',
    loadComponent: () =>
      import('./pages/conversations-page.component').then((m) => m.ConversationsPageComponent),
  },
] satisfies Routes;
