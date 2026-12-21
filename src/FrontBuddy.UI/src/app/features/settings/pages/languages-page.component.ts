import { Component } from '@angular/core';
import { PlaceholderPageComponent } from '@shared/components/placeholder-page.component';

@Component({
  selector: 'app-languages-page',
  imports: [PlaceholderPageComponent],
  template: `<app-placeholder-page titleKey="pages.languages.title" />`,
})
export class LanguagesPageComponent {}
