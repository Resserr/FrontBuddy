import { Component } from '@angular/core';
import { PlaceholderPageComponent } from '@shared/components/placeholder-page.component';

@Component({
  selector: 'app-staff-page',
  imports: [PlaceholderPageComponent],
  template: `<app-placeholder-page titleKey="pages.staff.title" />`,
})
export class StaffPageComponent {}
