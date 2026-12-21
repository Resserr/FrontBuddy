import { Component } from '@angular/core';
import { PlaceholderPageComponent } from '@shared/components/placeholder-page.component';

@Component({
  selector: 'app-telegram-page',
  imports: [PlaceholderPageComponent],
  template: `<app-placeholder-page titleKey="pages.telegram.title" />`,
})
export class TelegramPageComponent {}
