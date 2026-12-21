import { Routes } from '@angular/router';

export default [
  {
    path: '',
    title: 'pages.knowledge.title',
    loadComponent: () =>
      import('./pages/knowledge-page.component').then((m) => m.KnowledgePageComponent),
  },
] satisfies Routes;
