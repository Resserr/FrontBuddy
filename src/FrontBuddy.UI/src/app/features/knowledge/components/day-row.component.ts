import { Component, computed, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucidePlus, LucideX } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { DayForm } from '../models/opening-hours.model';
import { IntervalError, MAX_INTERVALS } from '../validation/hours';
import { DayTimelineComponent } from './day-timeline.component';
import { TimeInputComponent } from './interval-input.component';

/** One weekday row of the weekly schedule (KnowledgeHours.dc.html `.day`). */
@Component({
  selector: 'app-day-row',
  imports: [
    FormField,
    TranslocoPipe,
    ButtonDirective,
    ToggleSwitch,
    LucidePlus,
    LucideX,
    DayTimelineComponent,
    TimeInputComponent,
  ],
  template: `
    <div class="day" [attr.data-testid]="'day-' + value().day">
      <span class="day-name" [class.fb-muted]="!value().open" [id]="'day-name-' + value().day">{{
        label()
      }}</span>
      <p-toggleswitch
        [formField]="day().open"
        [ariaLabel]="'knowledge.hours.dayOpen' | transloco: { day: label() }"
        (onChange)="toggled.emit($event.checked)"
        [attr.data-testid]="'toggle-' + value().day"
      />
      <span class="flex flex-col gap-1">
        @if (value().open) {
          <span class="flex flex-wrap items-center gap-2">
            @for (interval of day().intervals; track $index; let j = $index) {
              <span class="flex items-center gap-2">
                <app-time-input
                  [field]="interval.start"
                  [inputId]="'time-' + value().day + '-' + j + '-start'"
                  [label]="'knowledge.hours.start' | transloco: { day: label(), n: j + 1 }"
                  [invalid]="hasError(j)"
                  [describedBy]="hasError(j) ? errorId(j) : null"
                />
                <span aria-hidden="true">–</span>
                <app-time-input
                  [field]="interval.end"
                  [inputId]="'time-' + value().day + '-' + j + '-end'"
                  [label]="'knowledge.hours.end' | transloco: { day: label(), n: j + 1 }"
                  [invalid]="hasError(j)"
                  [describedBy]="hasError(j) ? errorId(j) : null"
                />
                @if (value().intervals.length > 1) {
                  <button
                    pButton
                    type="button"
                    [text]="true"
                    severity="secondary"
                    size="small"
                    class="icon-button"
                    [attr.aria-label]="'knowledge.hours.removeInterval' | transloco: { n: j + 1 }"
                    (click)="removeInterval.emit(j)"
                  >
                    <svg lucideX [size]="14" aria-hidden="true"></svg>
                  </button>
                }
              </span>
            }
            @if (value().intervals.length < maxIntervals) {
              <button
                pButton
                type="button"
                [text]="true"
                severity="secondary"
                size="small"
                class="icon-button"
                [attr.aria-label]="('knowledge.hours.addBreak' | transloco) + ': ' + label()"
                [attr.data-testid]="'add-break-' + value().day"
                (click)="addBreak.emit()"
              >
                <svg lucidePlus [size]="14" aria-hidden="true"></svg>
              </button>
            }
          </span>
        } @else {
          <span class="fb-muted">{{ 'knowledge.hours.closed' | transloco }}</span>
        }
        @for (error of shownErrors(); track error.index) {
          <span class="field-error" role="alert" [id]="errorId(error.index)">{{
            'errors.validation.' + error.code | transloco
          }}</span>
        }
      </span>
      <app-day-timeline [intervals]="value().intervals" [open]="value().open" />
    </div>
  `,
  styles: `
    .day {
      display: grid;
      grid-template-columns: 120px 44px minmax(0, 1fr) minmax(160px, 1.1fr);
      gap: 14px;
      align-items: center;
      padding: 12px 20px;
      border-bottom: 1px solid var(--fb-border);
    }

    :host(:last-of-type) .day {
      border-bottom: 0;
    }

    .day-name {
      font-weight: 500;
    }

    .icon-button {
      width: 30px;
      height: 30px;
      padding: 0;
    }

    .field-error {
      font-size: 12px;
      color: var(--fb-red-fg);
    }
  `,
})
export class DayRowComponent {
  readonly day = input.required<FieldTree<DayForm>>();
  readonly label = input.required<string>();
  /** Errors to show for this day (index -1 = the whole day). */
  readonly errors = input<readonly IntervalError[]>([]);
  readonly toggled = output<boolean>();
  readonly addBreak = output<void>();
  readonly removeInterval = output<number>();

  protected readonly maxIntervals = MAX_INTERVALS;
  protected readonly value = computed(() => this.day()().value());
  protected readonly shownErrors = computed(() => this.errors());

  protected hasError(index: number): boolean {
    return this.errors().some((error) => error.index === index);
  }

  protected errorId(index: number): string {
    return `day-${this.value().day}-error-${index}`;
  }
}
