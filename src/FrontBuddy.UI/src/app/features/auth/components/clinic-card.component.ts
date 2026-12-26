import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideArrowRight } from '@lucide/angular';
import { Tag } from 'primeng/tag';
import { ClinicMembership } from '@core/session/current-user.model';
import { initials } from '@core/session/initials';

const AVATAR_TONES = ['tint', 'blue', 'amber', 'green', 'coral'] as const;

/**
 * One clinic on the picker (ClinicPicker.dc.html `.cp`). Address, request counts and bot
 * status are not shown: the API doesn't return them yet (spec Assumptions).
 */
@Component({
  selector: 'app-clinic-card',
  imports: [TranslocoPipe, LucideArrowRight, Tag],
  template: `
    <button
      type="button"
      class="cp"
      [class.cp-last]="lastUsed()"
      (click)="open.emit()"
      data-testid="clinic-card"
    >
      <span class="flex items-start gap-3.5">
        <span class="cp-avatar" [class]="'cp-avatar-' + tone()" aria-hidden="true">
          {{ clinicInitials() }}
        </span>
        <span class="cp-name" [title]="membership().name">{{ membership().name }}</span>
        @if (lastUsed()) {
          <span class="cp-last-label" data-testid="clinic-last-used">
            {{ 'clinics.lastUsed' | transloco }}
          </span>
        }
      </span>
      <span class="flex flex-wrap gap-2">
        <p-tag
          severity="secondary"
          [rounded]="true"
          [value]="'roles.' + membership().role | transloco"
        />
      </span>
      <span class="cp-open">
        {{ 'clinics.open' | transloco }}
        <svg lucideArrowRight aria-hidden="true"></svg>
      </span>
    </button>
  `,
  styles: `
    :host {
      display: block;
    }

    .cp {
      display: flex;
      flex-direction: column;
      gap: 18px;
      width: 100%;
      height: 100%;
      padding: 22px;
      border-radius: 16px;
      border: 1px solid var(--fb-border);
      background: var(--fb-surface);
      box-shadow: var(--fb-shadow-sm);
      color: var(--fb-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }

    .cp:hover {
      border-color: var(--fb-tint-2);
      box-shadow: var(--fb-shadow);
    }

    .cp:focus-visible {
      outline: 2px solid var(--fb-primary-strong);
      outline-offset: 2px;
    }

    .cp-last {
      border-color: var(--fb-tint-2);
      box-shadow: 0 0 0 3px var(--fb-tint);
    }

    .cp-avatar {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 13px;
      font-weight: 700;
    }

    .cp-avatar-tint {
      background: var(--fb-tint);
      color: var(--fb-primary-strong);
    }
    .cp-avatar-blue {
      background: var(--fb-blue-bg);
      color: var(--fb-blue-fg);
    }
    .cp-avatar-amber {
      background: var(--fb-amber-bg);
      color: var(--fb-amber-fg);
    }
    .cp-avatar-green {
      background: var(--fb-green-bg);
      color: var(--fb-green-fg);
    }
    .cp-avatar-coral {
      background: var(--fb-coral-bg);
      color: var(--fb-coral-fg);
    }

    .cp-name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 16px;
      font-weight: 650;
      line-height: 1.3;
    }

    .cp-last-label {
      font-size: 11.5px;
      color: var(--fb-text-2);
      white-space: nowrap;
    }

    .cp-open {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 600;
      color: var(--fb-primary-strong);
    }
  `,
})
export class ClinicCardComponent {
  readonly membership = input.required<ClinicMembership>();
  readonly lastUsed = input(false);
  /** Position in the list; picks the avatar colour like the artboard. */
  readonly index = input(0);
  readonly open = output<void>();

  protected readonly clinicInitials = computed(() => initials(this.membership().name));
  protected readonly tone = computed(() => AVATAR_TONES[this.index() % AVATAR_TONES.length]);
}
