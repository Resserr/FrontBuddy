import { Component, computed, effect, inject, input, OnInit, output, signal } from '@angular/core';
import { form, FormField, readonly } from '@angular/forms/signals';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { LucidePlus, LucideX } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { SelectButton } from 'primeng/selectbutton';
import {
  ExceptionForm,
  ExceptionInput,
  fromIsoDate,
  ScheduleException,
  toIsoDate,
} from '../models/opening-hours.model';
import { addBreak, checkDay, defaultInterval, MAX_INTERVALS } from '../validation/hours';
import { TimeInputComponent } from './interval-input.component';

/**
 * Add or edit one date exception: date, name, closed or different hours (contracts/ui-routes.md).
 * Rendered only while open. Delete asks for a second click inside the dialog.
 */
@Component({
  selector: 'app-exception-dialog',
  imports: [
    FormField,
    TranslocoPipe,
    ButtonDirective,
    DatePicker,
    Dialog,
    InputText,
    Message,
    SelectButton,
    LucidePlus,
    LucideX,
    TimeInputComponent,
  ],
  template: `
    <p-dialog
      [visible]="true"
      [modal]="true"
      [draggable]="false"
      [resizable]="false"
      [style]="{ width: '440px' }"
      [header]="
        (exception()
          ? 'knowledge.hours.exceptions.editTitle'
          : 'knowledge.hours.exceptions.addTitle'
        ) | transloco
      "
      (visibleChange)="!$event && closed.emit()"
    >
      <div class="flex flex-col gap-4" data-testid="exception-dialog">
        @if (conflict()) {
          <p-message severity="warn" data-testid="exception-conflict">
            <div class="flex flex-col gap-2">
              <strong>{{ 'knowledge.save.conflictTitle' | transloco }}</strong>
              <span>{{ 'knowledge.save.conflictText' | transloco }}</span>
              <span>
                <button
                  pButton
                  type="button"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  (click)="loadLatest.emit()"
                >
                  {{ 'knowledge.save.loadLatest' | transloco }}
                </button>
              </span>
            </div>
          </p-message>
        }
        @if (failed()) {
          <p-message severity="error">{{ 'knowledge.save.failed' | transloco }}</p-message>
        }
        <div>
          <label class="label" for="exception-date">{{
            'knowledge.hours.exceptions.date' | transloco
          }}</label>
          <p-datepicker
            inputId="exception-date"
            [formField]="f.date"
            [minDate]="minDate()"
            dateFormat="dd.mm.yy"
            [showIcon]="true"
            appendTo="body"
            [fluid]="true"
            [attr.data-testid]="'exception-date'"
          />
          @if (errorKey('date'); as key) {
            <p class="field-error" role="alert">{{ key | transloco }}</p>
          }
        </div>
        <div>
          <label class="label" for="exception-name">{{
            'knowledge.hours.exceptions.name' | transloco
          }}</label>
          <input
            id="exception-name"
            pInputText
            fluid
            [formField]="f.name"
            [attr.aria-invalid]="!!errorKey('name')"
          />
          @if (errorKey('name'); as key) {
            <p class="field-error" role="alert">{{ key | transloco }}</p>
          }
        </div>
        <div>
          <span class="label" id="exception-mode-label">{{
            'knowledge.hours.exceptions.mode' | transloco
          }}</span>
          <p-selectbutton
            [formField]="f.closed"
            [options]="modes()"
            optionLabel="label"
            optionValue="value"
            [allowEmpty]="false"
            ariaLabelledBy="exception-mode-label"
            (onChange)="modeChanged()"
            data-testid="exception-mode"
          />
        </div>
        @if (!model().closed) {
          <div class="flex flex-col gap-2">
            @for (interval of f.intervals; track $index; let j = $index) {
              <span class="flex items-center gap-2">
                <app-time-input
                  [field]="interval.start"
                  [inputId]="'exception-' + j + '-start'"
                  [label]="
                    ('knowledge.hours.exceptions.interval' | transloco: { n: j + 1 }) +
                    ' · ' +
                    ('knowledge.hours.start' | transloco: { day: '', n: j + 1 })
                  "
                  [invalid]="!!errorKey('intervals[' + j + ']')"
                />
                <span aria-hidden="true">–</span>
                <app-time-input
                  [field]="interval.end"
                  [inputId]="'exception-' + j + '-end'"
                  [label]="
                    ('knowledge.hours.exceptions.interval' | transloco: { n: j + 1 }) +
                    ' · ' +
                    ('knowledge.hours.end' | transloco: { day: '', n: j + 1 })
                  "
                  [invalid]="!!errorKey('intervals[' + j + ']')"
                />
                @if (model().intervals.length > 1) {
                  <button
                    pButton
                    type="button"
                    [text]="true"
                    severity="secondary"
                    size="small"
                    [attr.aria-label]="'knowledge.hours.removeInterval' | transloco: { n: j + 1 }"
                    (click)="removeInterval(j)"
                  >
                    <svg lucideX [size]="14" aria-hidden="true"></svg>
                  </button>
                }
              </span>
              @if (errorKey('intervals[' + j + ']'); as key) {
                <p class="field-error m-0" role="alert">{{ key | transloco }}</p>
              }
            }
            @if (errorKey('intervals'); as key) {
              <p class="field-error m-0" role="alert">{{ key | transloco }}</p>
            }
            @if (model().intervals.length < maxIntervals) {
              <span>
                <button
                  pButton
                  type="button"
                  [text]="true"
                  severity="secondary"
                  size="small"
                  (click)="addInterval()"
                >
                  <svg lucidePlus [size]="14" aria-hidden="true"></svg
                  >{{ 'knowledge.hours.addBreak' | transloco }}
                </button>
              </span>
            }
          </div>
        }
      </div>
      <ng-template #footer>
        <div class="flex w-full flex-wrap items-center gap-2">
          @if (exception()) {
            @if (confirmingDelete()) {
              <span class="text-[13px]" role="alert">{{
                'knowledge.hours.exceptions.deleteTitle' | transloco
              }}</span>
              <button
                pButton
                type="button"
                severity="danger"
                size="small"
                [loading]="saving()"
                (click)="delete.emit()"
                data-testid="confirm-delete"
              >
                {{ 'knowledge.hours.exceptions.delete' | transloco }}
              </button>
            } @else {
              <button
                pButton
                type="button"
                severity="danger"
                [text]="true"
                size="small"
                [disabled]="saving()"
                (click)="confirmingDelete.set(true)"
                data-testid="delete-exception"
              >
                {{ 'knowledge.hours.exceptions.delete' | transloco }}
              </button>
            }
          }
          <span class="flex-1"></span>
          <button
            pButton
            type="button"
            severity="secondary"
            [text]="true"
            size="small"
            [disabled]="saving()"
            (click)="closed.emit()"
          >
            {{ 'knowledge.hours.exceptions.cancel' | transloco }}
          </button>
          <button
            pButton
            type="button"
            size="small"
            [loading]="saving()"
            (click)="submit()"
            data-testid="save-exception"
          >
            {{ 'knowledge.hours.exceptions.save' | transloco }}
          </button>
        </div>
      </ng-template>
    </p-dialog>
  `,
  styleUrl: '../pages/knowledge-tab.css',
})
export class ExceptionDialogComponent implements OnInit {
  /** The exception being edited, or null to add one. */
  readonly exception = input<ScheduleException | null>(null);
  /** Pre-selected date for a new exception (e.g. the calendar day clicked). */
  readonly presetDate = input<string | null>(null);
  /** Today in the clinic's time zone: new exceptions can't be earlier. */
  readonly today = input.required<string>();
  readonly saving = input(false);
  readonly conflict = input(false);
  readonly failed = input(false);
  /** Field → error code returned by the API. */
  readonly serverErrors = input<Readonly<Record<string, string>>>({});

  readonly save = output<ExceptionInput>();
  readonly delete = output<void>();
  readonly loadLatest = output<void>();
  readonly closed = output<void>();
  readonly dirtyChange = output<boolean>();

  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(UiLanguageService);

  protected readonly maxIntervals = MAX_INTERVALS;
  protected readonly confirmingDelete = signal(false);
  protected readonly attempted = signal(false);
  protected readonly model = signal<ExceptionForm>({
    date: null,
    name: '',
    closed: true,
    intervals: [],
  });
  private readonly initial = signal('');
  /** True once the form differs from what was opened. */
  readonly dirty = computed(
    () => this.initial() !== '' && JSON.stringify(this.model()) !== this.initial(),
  );
  protected readonly f = form(this.model, (path) => {
    readonly(path, () => this.saving());
  });

  protected readonly minDate = computed(() =>
    this.exception() ? null : fromIsoDate(this.today()),
  );
  protected readonly modes = computed(() => {
    this.language.lang();
    return [
      { label: this.transloco.translate('knowledge.hours.exceptions.modeClosed'), value: true },
      { label: this.transloco.translate('knowledge.hours.exceptions.modeHours'), value: false },
    ];
  });

  constructor() {
    effect(() => this.dirtyChange.emit(this.dirty()));
  }

  private readonly clientErrors = computed<Record<string, string>>(() => {
    const value = this.model();
    const errors: Record<string, string> = {};
    if (!value.date) {
      errors['date'] = 'Field.Required';
    } else if (!this.exception() && toIsoDate(value.date) < this.today()) {
      errors['date'] = 'Exception.DateInPast';
    }
    const name = value.name.trim();
    if (!name) {
      errors['name'] = 'Field.Required';
    } else if (name.length > 100) {
      errors['name'] = 'Field.TooLong';
    }
    for (const error of checkDay(!value.closed, value.intervals)) {
      errors[error.index < 0 ? 'intervals' : `intervals[${error.index}]`] = error.code;
    }
    return errors;
  });
  private readonly errors = computed(() => ({
    ...(this.attempted() ? this.clientErrors() : {}),
    ...this.serverErrors(),
  }));

  ngOnInit(): void {
    const exception = this.exception();
    this.model.set(
      exception
        ? {
            date: fromIsoDate(exception.date),
            name: exception.name,
            closed: exception.closed,
            intervals: exception.intervals.map((i) => ({ start: i.start, end: i.end })),
          }
        : {
            date: fromIsoDate(this.presetDate() ?? this.today()),
            name: '',
            closed: true,
            intervals: [],
          },
    );
    this.initial.set(JSON.stringify(this.model()));
  }

  protected errorKey(field: string): string | null {
    const code = this.errors()[field];
    return code ? `errors.validation.${code}` : null;
  }

  protected modeChanged(): void {
    if (!this.model().closed && this.model().intervals.length === 0) {
      this.model.update((value) => ({ ...value, intervals: [defaultInterval()] }));
    }
  }

  protected addInterval(): void {
    this.model.update((value) => {
      const day = addBreak({ day: 'monday', open: true, intervals: value.intervals });
      return { ...value, intervals: day.intervals };
    });
  }

  protected removeInterval(index: number): void {
    this.model.update((value) => ({
      ...value,
      intervals: value.intervals.filter((_, j) => j !== index),
    }));
  }

  protected submit(): void {
    this.attempted.set(true);
    if (Object.keys(this.clientErrors()).length > 0) {
      return;
    }
    const value = this.model();
    this.save.emit({
      date: toIsoDate(value.date!),
      name: value.name.trim(),
      closed: value.closed,
      intervals: value.closed ? [] : value.intervals.map((i) => ({ start: i.start, end: i.end })),
    });
  }
}
