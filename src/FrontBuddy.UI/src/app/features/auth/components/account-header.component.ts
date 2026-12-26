import { Component, computed, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonDirective } from 'primeng/button';
import { initials } from '@core/session/initials';
import { SessionService } from '@core/session/session.service';

/** Header of the picker and account pages (ClinicPicker.dc.html): logo, user, sign out. */
@Component({
  selector: 'app-account-header',
  imports: [TranslocoPipe, ButtonDirective],
  template: `
    <header class="flex items-center justify-between gap-4 px-8 py-5">
      <div class="flex items-center gap-2.5">
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <rect width="28" height="28" rx="8" class="ah-logo-bg" />
          <path
            class="ah-logo-fg"
            d="M8 8.5h12a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-5.2L10 22v-3.5H8A2.5 2.5 0 0 1 5.5 16v-5A2.5 2.5 0 0 1 8 8.5Z"
          />
          <circle cx="10.8" cy="13.5" r="1.25" class="ah-logo-bg" />
          <circle cx="14" cy="13.5" r="1.25" class="ah-logo-bg" />
          <circle cx="17.2" cy="13.5" r="1.25" class="ah-logo-bg" />
        </svg>
        <span class="ah-wordmark">{{ 'app.name' | transloco }}</span>
      </div>
      <div class="flex min-w-0 items-center gap-2.5 text-[13px]">
        @if (session.user(); as user) {
          <span class="ah-avatar" aria-hidden="true">{{ userInitials() }}</span>
          <span class="flex min-w-0 flex-col leading-[1.25]">
            <span class="ah-truncate font-semibold" [title]="user.displayName">
              {{ user.displayName }}
            </span>
            <span class="ah-truncate fb-muted" [title]="user.email" data-testid="account-email">
              {{ user.email }}
            </span>
          </span>
        }
        <button
          pButton
          type="button"
          [text]="true"
          severity="secondary"
          size="small"
          class="ml-3"
          (click)="session.signOut()"
          data-testid="sign-out"
        >
          {{ 'clinics.signOut' | transloco }}
        </button>
      </div>
    </header>
  `,
  styles: `
    .ah-logo-bg {
      fill: var(--fb-primary);
    }

    .ah-logo-fg {
      fill: var(--fb-on-solid);
    }

    .ah-wordmark {
      font-size: 17px;
      font-weight: 650;
      letter-spacing: -0.02em;
    }

    .ah-avatar {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--fb-avatar-from), var(--fb-avatar-to));
      color: var(--fb-avatar-fg);
      font-size: 12px;
      font-weight: 700;
    }

    .ah-truncate {
      max-width: 260px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `,
})
export class AccountHeaderComponent {
  protected readonly session = inject(SessionService);
  protected readonly userInitials = computed(() =>
    initials(this.session.user()?.displayName ?? ''),
  );
}
