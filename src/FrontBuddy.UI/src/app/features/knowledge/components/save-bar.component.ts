import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonDirective } from 'primeng/button';

/**
 * "Discard changes / Save" bar from the footer of KnowledgePolicies.dc.html. The parent shows it only
 * while its form has unsaved changes (clarification Q1, FR-015a). A failed save keeps the edits and
 * turns Save into Retry (FR-019).
 */
@Component({
  selector: 'app-save-bar',
  imports: [TranslocoPipe, ButtonDirective],
  template: `
    <div
      class="save-bar flex flex-wrap items-center justify-end gap-2 px-5 py-3"
      role="region"
      [attr.aria-label]="'knowledge.save.barLabel' | transloco"
    >
      <span class="mr-auto text-[12.5px]" [class.fb-muted]="error() === null" aria-live="polite">
        @if (error() === 'network') {
          <span class="save-error" data-testid="save-error">{{
            'knowledge.save.failed' | transloco
          }}</span>
        } @else {
          {{ 'knowledge.save.unsaved' | transloco }}
        }
      </span>
      <button
        pButton
        type="button"
        severity="secondary"
        [text]="true"
        size="small"
        [disabled]="saving()"
        (click)="discard.emit()"
        data-testid="discard"
      >
        {{ 'knowledge.save.discard' | transloco }}
      </button>
      <button
        pButton
        type="button"
        size="small"
        [loading]="saving()"
        (click)="save.emit()"
        data-testid="save"
      >
        {{ (error() === 'network' ? 'knowledge.save.retry' : 'knowledge.save.save') | transloco }}
      </button>
    </div>
  `,
  styles: `
    .save-bar {
      background: var(--fb-surface-2);
      border-top: 1px solid var(--fb-border);
    }

    .save-error {
      color: var(--fb-red-fg);
      font-weight: 500;
    }
  `,
})
export class SaveBarComponent {
  readonly saving = input(false);
  readonly error = input<'network' | null>(null);
  readonly save = output<void>();
  readonly discard = output<void>();
}
