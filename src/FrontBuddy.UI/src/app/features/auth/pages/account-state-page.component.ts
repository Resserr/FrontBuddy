import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideBuilding2, LucideRotateCw, LucideTriangleAlert, LucideUserX } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { map } from 'rxjs';
import { AccountState, SessionService } from '@core/session/session.service';
import { FocusOnInitDirective } from '@shared/directives/focus-on-init.directive';
import { AccountHeaderComponent } from '../components/account-header.component';

const KEYS: Record<AccountState, string> = {
  'no-clinics': 'states.noClinics',
  inactive: 'states.inactive',
  unlinked: 'states.unlinked',
  unavailable: 'states.unavailable',
};

/**
 * Full-page account states, styled like the empty-state and error cards in
 * docs/design/source/SystemStates.dc.html (FR-021, FR-022, FR-025, FR-026).
 */
@Component({
  selector: 'app-account-state-page',
  imports: [
    TranslocoPipe,
    LucideBuilding2,
    LucideRotateCw,
    LucideTriangleAlert,
    LucideUserX,
    ButtonDirective,
    FocusOnInitDirective,
    AccountHeaderComponent,
  ],
  template: `
    <div class="flex min-h-dvh flex-col">
      <app-account-header />
      <main class="flex flex-1 items-start justify-center px-8 pt-16 pb-16">
        <section
          class="fb-state-card flex w-full max-w-[440px] flex-col items-center gap-2.5"
          [attr.data-testid]="'state-' + state()"
        >
          @switch (state()) {
            @case ('unavailable') {
              <span class="fb-state-icon fb-state-icon-error" aria-hidden="true">
                <svg lucideTriangleAlert [size]="22"></svg>
              </span>
            }
            @case ('no-clinics') {
              <span class="fb-state-icon fb-state-icon-tint" aria-hidden="true">
                <svg lucideBuilding2 [size]="22"></svg>
              </span>
            }
            @default {
              <span class="fb-state-icon fb-state-icon-muted" aria-hidden="true">
                <svg lucideUserX [size]="22"></svg>
              </span>
            }
          }
          <h1 class="fb-state-title" appFocusOnInit>{{ key() + '.title' | transloco }}</h1>
          <p class="fb-muted m-0 text-[13px]">
            {{ key() + '.text' | transloco: { email: session.user()?.email ?? '' } }}
          </p>
          @if (state() === 'unavailable') {
            <button
              pButton
              type="button"
              severity="secondary"
              [outlined]="true"
              size="small"
              [disabled]="retrying()"
              (click)="retry()"
              data-testid="retry"
            >
              <svg lucideRotateCw [size]="14" aria-hidden="true"></svg>
              {{ 'states.unavailable.retry' | transloco }}
            </button>
            <span class="fb-mono fb-muted text-[11px]" role="status">
              {{
                'states.unavailable.code' | transloco: { code: 'ME-UNAVAILABLE', time: failedAt() }
              }}
            </span>
          }
        </section>
      </main>
    </div>
  `,
})
export class AccountStatePageComponent {
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly state = toSignal(
    this.route.data.pipe(map((d) => d['state'] as AccountState)),
    { initialValue: this.route.snapshot.data['state'] as AccountState },
  );
  protected readonly key = computed(() => KEYS[this.state()]);
  protected readonly retrying = signal(false);
  protected readonly failedAt = signal(this.timeNow());

  protected async retry(): Promise<void> {
    this.retrying.set(true);
    try {
      await this.session.reload();
      this.failedAt.set(this.timeNow());
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(this.session.homeFor(returnUrl));
    } finally {
      this.retrying.set(false);
    }
  }

  private timeNow(): string {
    return new Date().toTimeString().slice(0, 8);
  }
}
