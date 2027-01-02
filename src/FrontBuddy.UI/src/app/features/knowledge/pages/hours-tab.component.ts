import { Component, computed, DOCUMENT, ElementRef, inject, OnInit, signal } from '@angular/core';
import { form, readonly } from '@angular/forms/signals';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LucideTriangleAlert } from '@lucide/angular';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { NowService } from '@core/time/now.service';
import { ExceptionDialogComponent } from '../components/exception-dialog.component';
import { ExceptionsCardComponent } from '../components/exceptions-card.component';
import { WeeklyScheduleCardComponent } from '../components/weekly-schedule-card.component';
import { HasUnsavedChanges } from '../guards/unsaved-changes.guard';
import {
  ExceptionInput,
  fromWeeklyForm,
  OpeningHours,
  ScheduleException,
  toWeeklyForm,
  WEEKDAYS,
  WeeklyForm,
  WeeklySchedule,
} from '../models/opening-hours.model';
import { KnowledgeStateService } from '../services/knowledge-state.service';
import { OpeningHoursApiService } from '../services/opening-hours-api.service';
import {
  addBreak,
  checkDay,
  copyMondayToWeekdays,
  defaultInterval,
  IntervalError,
  todayIn,
  typicalWeek,
  utcOffset,
  weekdayName,
} from '../validation/hours';

const DAY_FIELD = /^days\[(\d+)\](?:\.intervals\[(\d+)\])?$/;

/** Opening hours tab, KnowledgeHours.dc.html (FR-022). */
@Component({
  selector: 'app-hours-tab',
  imports: [
    TranslocoPipe,
    ButtonDirective,
    Message,
    Skeleton,
    LucideTriangleAlert,
    WeeklyScheduleCardComponent,
    ExceptionsCardComponent,
    ExceptionDialogComponent,
  ],
  templateUrl: './hours-tab.component.html',
  styleUrl: './knowledge-tab.css',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class HoursTabComponent implements OnInit, HasUnsavedChanges {
  private readonly api = inject(OpeningHoursApiService);
  private readonly state = inject(KnowledgeStateService);
  private readonly now = inject(NowService);
  private readonly messages = inject(MessageService);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(UiLanguageService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly document = inject(DOCUMENT);

  protected readonly status = signal<'loading' | 'failed' | 'ready'>('loading');
  protected readonly hours = signal<OpeningHours | null>(null);

  // Weekly schedule form
  private readonly savedWeekly = signal<WeeklyForm | null>(null);
  private readonly weeklyVersion = signal<string | null>(null);
  protected readonly weeklyModel = signal<WeeklyForm>(typicalWeek());
  protected readonly weeklyStarted = signal(false);
  protected readonly weeklySaving = signal(false);
  protected readonly weeklySaveError = signal<'network' | null>(null);
  protected readonly weeklyConflict = signal(false);
  private readonly weeklyAttempted = signal(false);
  private readonly weeklyServerErrors = signal<{ field: string; code: string }[]>([]);
  protected readonly weeklyForm = form(this.weeklyModel, (path) => {
    readonly(path, () => this.weeklySaving());
  });

  protected readonly weeklyNotSet = computed(
    () => this.savedWeekly() === null && !this.weeklyStarted(),
  );
  protected readonly weeklyDirty = computed(
    () =>
      this.weeklyStarted() &&
      JSON.stringify(this.weeklyModel()) !== JSON.stringify(this.savedWeekly()),
  );
  protected readonly dayErrors = computed<IntervalError[][]>(() => {
    const days = this.weeklyModel().days;
    const errors: IntervalError[][] = days.map((day) =>
      this.weeklyAttempted() ? checkDay(day.open, day.intervals) : [],
    );
    for (const error of this.weeklyServerErrors()) {
      const match = DAY_FIELD.exec(error.field);
      if (match) {
        const index = Number(match[1]);
        const interval = match[2] === undefined ? -1 : Number(match[2]);
        if (!errors[index]?.some((e) => e.index === interval && e.code === error.code)) {
          errors[index] = [...(errors[index] ?? []), { index: interval, code: error.code }];
        }
      }
    }
    return errors;
  });
  protected readonly weekError = computed(
    () => this.weeklyServerErrors().find((error) => error.field === 'days')?.code ?? null,
  );

  // Date exceptions
  protected readonly exceptions = computed(() => this.hours()?.exceptions ?? []);
  protected readonly today = computed(() => {
    const zone = this.hours()?.timeZone;
    return zone ? todayIn(zone, new Date(this.now.now())) : '';
  });
  protected readonly dialog = signal<{
    exception: ScheduleException | null;
    presetDate: string | null;
  } | null>(null);
  protected readonly dialogSaving = signal(false);
  protected readonly dialogConflict = signal(false);
  protected readonly dialogFailed = signal(false);
  protected readonly dialogServerErrors = signal<Record<string, string>>({});
  private readonly dialogDirty = signal(false);

  protected readonly dayLabels = computed(() =>
    WEEKDAYS.map((_, index) => weekdayName(index, this.language.lang())),
  );
  protected readonly zoneOffset = computed(() => {
    const zone = this.hours()?.timeZone;
    return zone ? utcOffset(zone, new Date(this.now.now())) : '';
  });
  protected readonly zoneLabel = computed(() => {
    this.language.lang();
    const zone = this.hours()?.timeZone ?? '';
    const key = `timeZones.${zone}`;
    const label = this.transloco.translate(key);
    return label && label !== key ? label : zone;
  });

  ngOnInit(): void {
    void this.load();
  }

  hasUnsavedChanges(): boolean {
    return (
      this.status() === 'ready' &&
      (this.weeklyDirty() || (this.dialog() !== null && this.dialogDirty()))
    );
  }

  confirmLeave(): Promise<boolean> {
    return this.state.confirmLeave();
  }

  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  protected async load(): Promise<void> {
    this.status.set('loading');
    const result = await this.api.get();
    if (result.kind === 'failed') {
      this.status.set('failed');
      return;
    }
    this.hours.set(result.value);
    this.applyWeekly(result.value.weekly);
    this.status.set('ready');
  }

  protected useTypicalWeek(): void {
    this.weeklyModel.set(typicalWeek());
    this.weeklyStarted.set(true);
  }

  protected copyMonday(): void {
    this.weeklyModel.update(copyMondayToWeekdays);
  }

  protected dayToggled(index: number, open: boolean): void {
    if (open && this.weeklyModel().days[index].intervals.length === 0) {
      this.updateDay(index, (day) => ({ ...day, intervals: [defaultInterval()] }));
    }
  }

  protected addBreak(index: number): void {
    this.updateDay(index, addBreak);
  }

  protected removeInterval(index: number, interval: number): void {
    this.updateDay(index, (day) => ({
      ...day,
      intervals: day.intervals.filter((_, j) => j !== interval),
    }));
  }

  protected discardWeekly(): void {
    const saved = this.savedWeekly();
    this.weeklyModel.set(saved ? structuredClone(saved) : typicalWeek());
    this.weeklyStarted.set(saved !== null);
    this.resetWeeklyFeedback();
  }

  protected async loadLatest(): Promise<void> {
    this.resetWeeklyFeedback();
    await this.load();
  }

  protected async saveWeekly(): Promise<void> {
    if (this.weeklySaving()) {
      return;
    }
    this.weeklyServerErrors.set([]);
    this.weeklyAttempted.set(true);
    if (this.dayErrors().some((errors) => errors.length > 0)) {
      this.focusFirstInvalid();
      return;
    }

    this.weeklySaving.set(true);
    this.weeklySaveError.set(null);
    const result = await this.api.saveWeekly(
      fromWeeklyForm(this.weeklyModel()),
      this.weeklyVersion(),
    );
    this.weeklySaving.set(false);

    switch (result.kind) {
      case 'ok':
        this.hours.update((hours) => (hours ? { ...hours, weekly: result.value } : hours));
        this.applyWeekly(result.value);
        this.resetWeeklyFeedback();
        this.now.tick();
        this.messages.add({
          severity: 'success',
          summary: this.transloco.translate('knowledge.save.savedTitle'),
          life: 4000,
        });
        break;
      case 'validation':
        this.weeklyServerErrors.set([...result.errors]);
        this.focusFirstInvalid();
        break;
      case 'conflict':
        this.weeklyConflict.set(true);
        break;
      default:
        this.weeklySaveError.set('network');
    }
  }

  protected openException(
    exception: ScheduleException | null,
    presetDate: string | null = null,
  ): void {
    this.dialogSaving.set(false);
    this.dialogConflict.set(false);
    this.dialogFailed.set(false);
    this.dialogServerErrors.set({});
    this.dialogDirty.set(false);
    this.dialog.set({ exception, presetDate });
  }

  protected closeException(): void {
    this.dialog.set(null);
    this.dialogDirty.set(false);
  }

  protected setDialogDirty(dirty: boolean): void {
    this.dialogDirty.set(dirty);
  }

  protected async saveException(input: ExceptionInput): Promise<void> {
    const editing = this.dialog()?.exception ?? null;
    this.dialogSaving.set(true);
    this.dialogFailed.set(false);
    this.dialogServerErrors.set({});
    const result = editing
      ? await this.api.updateException(editing.id, input, editing.version)
      : await this.api.createException(input);
    this.dialogSaving.set(false);

    switch (result.kind) {
      case 'ok':
        this.replaceException(editing?.id ?? null, result.value);
        this.state.lastSavedUtc.set(result.value.updatedOnUtc);
        this.afterExceptionSaved('knowledge.save.savedTitle');
        break;
      case 'validation':
        this.dialogServerErrors.set(
          Object.fromEntries(result.errors.map((e) => [e.field, e.code])),
        );
        break;
      case 'duplicate-date':
        this.dialogServerErrors.set({ date: 'ScheduleException.DuplicateDate' });
        break;
      case 'conflict':
      case 'not-found':
        this.dialogConflict.set(true);
        break;
      default:
        this.dialogFailed.set(true);
    }
  }

  protected async deleteException(): Promise<void> {
    const editing = this.dialog()?.exception;
    if (!editing) {
      return;
    }
    this.dialogSaving.set(true);
    this.dialogFailed.set(false);
    const result = await this.api.deleteException(editing.id, editing.version);
    this.dialogSaving.set(false);

    switch (result.kind) {
      case 'ok':
        this.replaceException(editing.id, null);
        this.state.lastSavedUtc.set(new Date(this.now.now()).toISOString());
        this.afterExceptionSaved('knowledge.hours.exceptions.deleted');
        break;
      case 'conflict':
      case 'not-found':
        this.dialogConflict.set(true);
        break;
      default:
        this.dialogFailed.set(true);
    }
  }

  /** "Load latest" from the dialog: refreshes the exceptions only, keeping weekly edits on screen. */
  protected async reloadExceptions(): Promise<void> {
    this.closeException();
    const result = await this.api.get();
    if (result.kind === 'ok') {
      this.hours.update((hours) =>
        hours ? { ...hours, exceptions: result.value.exceptions } : result.value,
      );
    }
  }

  private afterExceptionSaved(summaryKey: string): void {
    this.closeException();
    this.now.tick();
    this.messages.add({
      severity: 'success',
      summary: this.transloco.translate(summaryKey),
      life: 4000,
    });
  }

  private replaceException(id: string | null, value: ScheduleException | null): void {
    this.hours.update((hours) => {
      if (!hours) {
        return hours;
      }
      const others = hours.exceptions.filter((exception) => exception.id !== id);
      const exceptions = value ? [...others, value] : others;
      return { ...hours, exceptions: exceptions.sort((a, b) => a.date.localeCompare(b.date)) };
    });
  }

  private updateDay(
    index: number,
    change: (day: WeeklyForm['days'][number]) => WeeklyForm['days'][number],
  ): void {
    this.weeklyModel.update((form) => ({
      days: form.days.map((day, i) => (i === index ? change(day) : day)),
    }));
  }

  private applyWeekly(weekly: WeeklySchedule | null): void {
    const values = weekly ? toWeeklyForm(weekly) : null;
    this.savedWeekly.set(values);
    this.weeklyVersion.set(weekly?.version ?? null);
    this.weeklyModel.set(values ? structuredClone(values) : typicalWeek());
    this.weeklyStarted.set(values !== null);
    this.state.lastSavedUtc.set(weekly?.updatedOnUtc ?? null);
  }

  private resetWeeklyFeedback(): void {
    this.weeklyAttempted.set(false);
    this.weeklyServerErrors.set([]);
    this.weeklySaveError.set(null);
    this.weeklyConflict.set(false);
  }

  private focusFirstInvalid(): void {
    this.document.defaultView?.setTimeout(() => {
      const root = this.host.nativeElement as HTMLElement;
      const target =
        root.querySelector<HTMLElement>('input[aria-invalid="true"]') ??
        root.querySelector<HTMLElement>('.field-error');
      target?.focus();
    });
  }
}
