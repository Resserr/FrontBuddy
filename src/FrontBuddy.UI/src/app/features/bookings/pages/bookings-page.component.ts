import { Component } from '@angular/core';
import { PlaceholderPageComponent } from '@shared/components/placeholder-page.component';

@Component({
  selector: 'app-bookings-page',
  imports: [PlaceholderPageComponent],
  template: `<app-placeholder-page titleKey="pages.bookings.title" />`,
})
export class BookingsPageComponent {}
