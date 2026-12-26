import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideLock } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { FocusOnInitDirective } from '@shared/directives/focus-on-init.directive';

/** "No access" card from docs/design/source/SystemStates.dc.html. Presentational only. */
@Component({
  selector: 'app-no-access-state',
  imports: [RouterLink, TranslocoPipe, LucideLock, ButtonDirective, FocusOnInitDirective],
  template: `
    <section class="fb-state-card mx-auto flex max-w-[420px] flex-col items-center gap-2.5">
      <span class="fb-state-icon fb-state-icon-muted" aria-hidden="true">
        <svg lucideLock [size]="22"></svg>
      </span>
      <h1 class="fb-state-title" appFocusOnInit data-testid="no-access-title">
        {{ headingKey() | transloco }}
      </h1>
      @if (roleKey(); as roleKey) {
        <p class="fb-muted m-0 text-[13px]">
          {{ 'states.noAccess.text' | transloco: { role: (roleKey | transloco) } }}
        </p>
      }
      <a pButton [routerLink]="homeLink()" severity="secondary" [outlined]="true" size="small">
        {{ 'states.noAccess.home' | transloco }}
      </a>
    </section>
  `,
})
export class NoAccessStateComponent {
  readonly headingKey = input('states.noAccess.title');
  /** Translation key of the user's role (`roles.*`), or null. */
  readonly roleKey = input<string | null>(null);
  readonly homeLink = input('/');
}
