import { Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LucidePencil, LucidePlus } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { ScheduleException, toIsoDate } from '../models/opening-hours.model';

interface Mark {
  readonly kind: 'closed' | 'different';
  readonly label: string;
}

/**
 * "Exceptions and holidays" card from KnowledgeHours.dc.html: month calendar with closed (red) and
 * different-hours (amber) dates, legend, and the list of upcoming exceptions. "Today" is in the clinic's
 * time zone.
 */
@Component({
  selector: 'app-exceptions-card',
  imports: [TranslocoPipe, ButtonDirective, DatePicker, LucidePencil, LucidePlus],
  template: `
    <section class="card" aria-labelledby="exceptions-title">
      <div class="head flex items-center gap-3 px-5 py-[18px]">
        <div class="flex-1">
          <h2 id="exceptions-title">{{ 'knowledge.hours.exceptions.title' | transloco }}</h2>
          <p class="fb-muted m-0 mt-0.5 text-[13px]">
            {{ 'knowledge.hours.exceptions.subtitle' | transloco }}
          </p>
        </div>
        <button
          pButton
          type="button"
          size="small"
          [attr.aria-label]="'knowledge.hours.exceptions.addLabel' | transloco"
          (click)="add.emit(null)"
          data-testid="add-exception"
        >
          <svg lucidePlus [size]="14" aria-hidden="true"></svg>
          {{ 'knowledge.hours.exceptions.add' | transloco }}
        </button>
      </div>
      <div class="px-5 py-4">
        <p-datepicker
          [inline]="true"
          [firstDayOfWeek]="1"
          [showOtherMonths]="false"
          [fluid]="true"
          (onSelect)="dateClicked($event)"
          styleClass="exceptions-calendar"
          data-testid="exceptions-calendar"
        >
          <ng-template #date let-date>
            @let mark = markOf(date);
            <span class="cal-day fb-num" [class]="mark ? 'cal-day ' + mark.kind : 'cal-day'">
              {{ date.day }}
              @if (mark) {
                <span class="dot" aria-hidden="true"></span>
                <span class="sr-only">({{ mark.label }})</span>
              }
            </span>
          </ng-template>
        </p-datepicker>
        <div class="fb-muted mt-3 flex gap-3.5 text-xs">
          <span class="flex items-center gap-1.5"
            ><span class="swatch closed" aria-hidden="true"></span
            >{{ 'knowledge.hours.exceptions.legendClosed' | transloco }}</span
          >
          <span class="flex items-center gap-1.5"
            ><span class="swatch different" aria-hidden="true"></span
            >{{ 'knowledge.hours.exceptions.legendDifferent' | transloco }}</span
          >
        </div>
      </div>
      <div class="list">
        @if (upcoming().length === 0) {
          <p class="fb-muted m-0 px-5 py-3 text-[13px]" data-testid="no-exceptions">
            {{ 'knowledge.hours.exceptions.empty' | transloco }}
          </p>
        } @else {
          <ul
            class="m-0 list-none p-0"
            [attr.aria-label]="'knowledge.hours.exceptions.listLabel' | transloco"
          >
            @for (exception of upcoming(); track exception.id) {
              <li
                class="row flex items-center gap-3 px-5 py-3"
                [attr.data-testid]="'exception-' + exception.date"
              >
                <span class="date fb-num">{{ shortDate(exception.date) }}</span>
                <span class="min-w-0 flex-1 break-words">{{ exception.name }}</span>
                @if (exception.closed) {
                  <span class="fb-num closed-text text-xs">{{
                    'knowledge.hours.closed' | transloco
                  }}</span>
                } @else {
                  <span class="fb-num different-text text-xs">{{ hoursText(exception) }}</span>
                }
                <button
                  pButton
                  type="button"
                  [text]="true"
                  severity="secondary"
                  size="small"
                  class="icon-button"
                  [attr.aria-label]="
                    'knowledge.hours.exceptions.edit' | transloco: { name: exception.name }
                  "
                  (click)="edit.emit(exception)"
                >
                  <svg lucidePencil [size]="14" aria-hidden="true"></svg>
                </button>
              </li>
            }
          </ul>
        }
      </div>
    </section>
  `,
  styleUrls: ['../pages/knowledge-tab.css'],
  styles: `
    .head {
      border-bottom: 1px solid var(--fb-border);
    }

    .list {
      border-top: 1px solid var(--fb-border);
    }

    .row + .row {
      border-top: 1px solid var(--fb-border);
    }

    .date {
      width: 52px;
      font-weight: 600;
    }

    .closed-text {
      color: var(--fb-red-fg);
      font-weight: 500;
    }

    .different-text {
      color: var(--fb-amber-fg);
      font-weight: 500;
    }

    .icon-button {
      width: 30px;
      height: 30px;
      padding: 0;
    }

    .cal-day {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      width: 100%;
      height: 100%;
      border-radius: 9px;
    }

    .cal-day.closed {
      background: var(--fb-red-bg);
      color: var(--fb-red-fg);
      font-weight: 600;
    }

    .cal-day.different {
      background: var(--fb-amber-bg);
      color: var(--fb-amber-fg);
      font-weight: 600;
    }

    .dot {
      width: 4px;
      height: 4px;
      border-radius: 50%;
    }

    .closed .dot {
      background: var(--fb-red);
    }

    .different .dot {
      background: var(--fb-amber);
    }

    .swatch {
      width: 8px;
      height: 8px;
      border-radius: 3px;
    }

    .swatch.closed {
      background: var(--fb-red-bg);
      box-shadow: inset 0 0 0 1px var(--fb-red);
    }

    .swatch.different {
      background: var(--fb-amber-bg);
      box-shadow: inset 0 0 0 1px var(--fb-amber);
    }
  `,
})
export class ExceptionsCardComponent {
  private readonly language = inject(UiLanguageService);
  private readonly transloco = inject(TranslocoService);

  readonly exceptions = input<readonly ScheduleException[]>([]);
  /** Today in the clinic's time zone, `yyyy-MM-dd`. */
  readonly today = input.required<string>();
  readonly add = output<string | null>();
  readonly edit = output<ScheduleException>();

  protected readonly upcoming = computed(() =>
    [...this.exceptions()]
      .filter((exception) => exception.date >= this.today())
      .sort((a, b) => a.date.localeCompare(b.date)),
  );

  private readonly byDate = computed(() => {
    const lang = this.language.lang();
    const map = new Map<string, { exception: ScheduleException; mark: Mark }>();
    for (const exception of this.exceptions()) {
      const date = this.longDate(exception.date, lang);
      map.set(exception.date, {
        exception,
        mark: exception.closed
          ? {
              kind: 'closed',
              label: this.transloco.translate('knowledge.hours.exceptions.markClosed', { date }),
            }
          : {
              kind: 'different',
              label: this.transloco.translate('knowledge.hours.exceptions.markDifferent', { date }),
            },
      });
    }
    return map;
  });

  protected markOf(date: { day: number; month: number; year: number }): Mark | null {
    return this.byDate().get(isoOf(date))?.mark ?? null;
  }

  protected dateClicked(date: Date): void {
    const iso = toIsoDate(date);
    const existing = this.byDate().get(iso)?.exception;
    if (existing) {
      this.edit.emit(existing);
    } else if (iso >= this.today()) {
      this.add.emit(iso);
    }
  }

  protected shortDate(iso: string): string {
    const [year, month, day] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat(this.language.lang(), {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    })
      .format(new Date(Date.UTC(year, month - 1, day)))
      .replace('.', '');
  }

  protected hoursText(exception: ScheduleException): string {
    return exception.intervals.map((interval) => `${interval.start}–${interval.end}`).join(', ');
  }

  private longDate(iso: string, lang: string): string {
    const [year, month, day] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
      new Date(Date.UTC(year, month - 1, day)),
    );
  }
}

function isoOf(date: { day: number; month: number; year: number }): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.year}-${pad(date.month + 1)}-${pad(date.day)}`;
}
