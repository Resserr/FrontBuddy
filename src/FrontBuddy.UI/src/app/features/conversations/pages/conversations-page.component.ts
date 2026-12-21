import { Component } from '@angular/core';
import { PlaceholderPageComponent } from '@shared/components/placeholder-page.component';

@Component({
  selector: 'app-conversations-page',
  imports: [PlaceholderPageComponent],
  template: `<app-placeholder-page titleKey="pages.conversations.title" />`,
})
export class ConversationsPageComponent {}
