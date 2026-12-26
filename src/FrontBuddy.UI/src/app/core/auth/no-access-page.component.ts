import { Component, inject } from '@angular/core';
import { ShellStateService } from '@core/shell/shell-state.service';
import { NoAccessStateComponent } from '@shared/components/no-access-state.component';

/** Shown in place of a page the user's role can't use; the URL stays (clarification 3). */
@Component({
  selector: 'app-no-access-page',
  imports: [NoAccessStateComponent],
  template: `
    <app-no-access-state headingKey="states.noAccess.sectionTitle" [roleKey]="shell.roleKey()" />
  `,
})
export class NoAccessPageComponent {
  protected readonly shell = inject(ShellStateService);
}
