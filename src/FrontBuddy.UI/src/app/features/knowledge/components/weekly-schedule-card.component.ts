import { Component, input, output } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCalendarX, LucideCopy } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { WeeklyForm } from '../models/opening-hours.model';
import { IntervalError } from '../validation/hours';
import { DayRowComponent } from './day-row.component';
import { SaveBarComponent } from './save-bar.component';

/** "Weekly schedule" card from KnowledgeHours.dc.html, with its empty state and save bar. */
@Component({
  selector: 'app-weekly-schedule-card',
  imports: [
    TranslocoPipe,
    ButtonDirective,
    LucideCalendarX,
    LucideCopy,
    DayRowComponent,
    SaveBarComponent,
  ],
  template: `
    <section class="card" aria-labelledby="weekly-title">
      <div class="head flex flex-wrap items-center gap-3 px-5 py-[18px]">
        <div class="min-w-[200px] flex-1">
          <h2 id="weekly-title">{{ 'knowledge.hours.weeklyTitle' | transloco }}</h2>
          <p class="fb-muted m-0 mt-0.5 text-[13px]" data-testid="weekly-subtitle">
            {{
              'knowledge.hours.weeklySubtitle'
                | transloco: { zone: zoneLabel(), offset: zoneOffset() }
            }}
          </p>
        </div>
        @if (!notSet()) {
          <button
            pButton
            type="button"
            severity="secondary"
            [outlined]="true"
            size="small"
            (click)="copyMonday.emit()"
            data-testid="copy-monday"
          >
            <svg lucideCopy [size]="14" aria-hidden="true"></svg>
            {{ 'knowledge.hours.copyMonToWeekdays' | transloco }}
          </button>
        }
      </div>
      @if (notSet()) {
        <div
          class="flex flex-col items-center gap-2.5 px-5 py-8 text-center"
          data-testid="weekly-not-set"
        >
          <span class="fb-state-icon fb-state-icon-tint" aria-hidden="true"
            ><svg lucideCalendarX [size]="22"></svg
          ></span>
          <h3 class="fb-state-title m-0">{{ 'knowledge.hours.notSetTitle' | transloco }}</h3>
          <p class="fb-muted m-0 max-w-[380px] text-[13px]">
            {{ 'knowledge.hours.notSetText' | transloco }}
          </p>
          <button
            pButton
            type="button"
            size="small"
            (click)="useTypicalWeek.emit()"
            data-testid="typical-week"
          >
            {{ 'knowledge.hours.typicalWeek' | transloco }}
          </button>
        </div>
      } @else {
        <div class="day-head" aria-hidden="true">
          <span class="fb-eyebrow">{{ 'knowledge.hours.day' | transloco }}</span>
          <span></span>
          <span class="fb-eyebrow">{{ 'knowledge.hours.hours' | transloco }}</span>
          <span class="fb-num fb-muted flex justify-between text-[11px]">
            <span>06</span><span>12</span><span>18</span><span>24</span>
          </span>
        </div>
        @if (weekError(); as code) {
          <p class="field-error px-5 pt-2" role="alert">
            {{ 'errors.validation.' + code | transloco }}
          </p>
        }
        @for (day of form().days; track $index; let i = $index) {
          <app-day-row
            [day]="day"
            [label]="dayLabels()[i]"
            [errors]="dayErrors()[i] ?? []"
            (toggled)="dayToggled.emit({ index: i, open: $event })"
            (addBreak)="addBreak.emit(i)"
            (removeInterval)="removeInterval.emit({ index: i, interval: $event })"
          />
        }
      }
      @if (dirty()) {
        <app-save-bar
          [saving]="saving()"
          [error]="saveError()"
          (save)="save.emit()"
          (discard)="discard.emit()"
        />
      }
    </section>
  `,
  styleUrls: ['../pages/knowledge-tab.css'],
  styles: `
    .head {
      border-bottom: 1px solid var(--fb-border);
    }

    .day-head {
      display: grid;
      grid-template-columns: 120px 44px minmax(0, 1fr) minmax(160px, 1.1fr);
      gap: 14px;
      align-items: center;
      padding: 8px 20px;
      background: var(--fb-surface-2);
      border-bottom: 1px solid var(--fb-border);
    }
  `,
})
export class WeeklyScheduleCardComponent {
  readonly form = input.required<FieldTree<WeeklyForm>>();
  readonly dayLabels = input.required<readonly string[]>();
  readonly zoneLabel = input.required<string>();
  readonly zoneOffset = input.required<string>();
  readonly notSet = input(false);
  readonly dayErrors = input<readonly (readonly IntervalError[])[]>([]);
  readonly weekError = input<string | null>(null);
  readonly dirty = input(false);
  readonly saving = input(false);
  readonly saveError = input<'network' | null>(null);

  readonly copyMonday = output<void>();
  readonly useTypicalWeek = output<void>();
  readonly dayToggled = output<{ index: number; open: boolean }>();
  readonly addBreak = output<number>();
  readonly removeInterval = output<{ index: number; interval: number }>();
  readonly save = output<void>();
  readonly discard = output<void>();
}
