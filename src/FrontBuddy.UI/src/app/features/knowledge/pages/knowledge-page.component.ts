import { Component } from '@angular/core';
import { PlaceholderPageComponent } from '@shared/components/placeholder-page.component';

@Component({
  selector: 'app-knowledge-page',
  imports: [PlaceholderPageComponent],
  template: `<app-placeholder-page titleKey="pages.knowledge.title" />`,
})
export class KnowledgePageComponent {}
