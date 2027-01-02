import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { expectNoAxeViolations } from '@testing/axe';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { OpeningHours, ScheduleException, WeeklySchedule } from '../models/opening-hours.model';
import { todayIn } from '../validation/hours';
import { LoadResult, SaveResult } from '../models/save-result.model';
import { KnowledgeStateService } from '../services/knowledge-state.service';
import { OpeningHoursApiService } from '../services/opening-hours-api.service';
import { HoursTabComponent } from './hours-tab.component';

const NINE_TO_EIGHT = [{ start: '09:00', end: '20:00' }];

export const WEEKLY: WeeklySchedule = {
  days: [
    { day: 'monday', closed: false, intervals: NINE_TO_EIGHT },
    { day: 'tuesday', closed: false, intervals: NINE_TO_EIGHT },
    {
      day: 'wednesday',
      closed: false,
      intervals: [
        { start: '09:00', end: '13:00' },
        { start: '14:00', end: '20:00' },
      ],
    },
    { day: 'thursday', closed: false, intervals: NINE_TO_EIGHT },
    { day: 'friday', closed: false, intervals: NINE_TO_EIGHT },
    { day: 'saturday', closed: false, intervals: [{ start: '09:00', end: '15:00' }] },
    { day: 'sunday', closed: true, intervals: [] },
  ],
  version: 'v1',
  updatedOnUtc: '2026-12-26T10:00:00Z',
};

export const HOURS: OpeningHours = { timeZone: 'Europe/Kyiv', weekly: WEEKLY, exceptions: [] };

describe('HoursTabComponent', () => {
  let api: {
    get: ReturnType<typeof vi.fn<() => Promise<LoadResult<OpeningHours>>>>;
    saveWeekly: ReturnType<typeof vi.fn<() => Promise<SaveResult<WeeklySchedule>>>>;
    createException: ReturnType<typeof vi.fn<() => Promise<SaveResult<ScheduleException>>>>;
    updateException: ReturnType<typeof vi.fn<() => Promise<SaveResult<ScheduleException>>>>;
    deleteException: ReturnType<typeof vi.fn<() => Promise<SaveResult<null>>>>;
  };
  let state: KnowledgeStateService;

  function configure(lang: 'uk' | 'en') {
    api = {
      get: vi.fn(),
      saveWeekly: vi.fn(),
      createException: vi.fn(),
      updateException: vi.fn(),
      deleteException: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [
        HoursTabComponent,
        getTranslocoTestingModule({
          translocoConfig: {
            availableLangs: ['uk', 'en'],
            defaultLang: 'uk',
            reRenderOnLangChange: true,
          },
        }),
      ],
      providers: [
        providePrimeNG({ theme: 'none' }),
        MessageService,
        ConfirmationService,
        KnowledgeStateService,
        { provide: OpeningHoursApiService, useValue: api },
      ],
    });
    state = TestBed.inject(KnowledgeStateService);
    TestBed.inject(TranslocoService).setActiveLang(lang);
  }

  beforeEach(() => configure('uk'));

  async function render(hours: OpeningHours | null = HOURS) {
    api.get.mockResolvedValue(hours ? { kind: 'ok', value: hours } : { kind: 'failed' });
    const fixture = TestBed.createComponent(HoursTabComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  const byTestId = (el: HTMLElement, id: string) =>
    el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const click = (fixture: { detectChanges(): void }, el: HTMLElement | null) => {
    el!.dispatchEvent(new Event('click'));
    fixture.detectChanges();
  };
  const segments = (el: HTMLElement, day: string) =>
    byTestId(el, `day-${day}`)!.querySelectorAll('.segment').length;
  const times = (el: HTMLElement, day: string) =>
    Array.from(byTestId(el, `day-${day}`)!.querySelectorAll('input.time')).map(
      (i) => (i as HTMLInputElement).value,
    );

  it('shows seven days Monday first, with intervals, timeline and time zone', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('app-day-row').length).toBe(7);
    expect(el.querySelector('app-day-row')?.textContent).toContain('Понеділок');
    expect(times(el, 'wednesday')).toEqual(['09:00', '13:00', '14:00', '20:00']);
    expect(segments(el, 'wednesday')).toBe(2);
    expect(byTestId(el, 'day-sunday')?.textContent).toContain('Зачинено');
    expect(byTestId(el, 'weekly-subtitle')?.textContent).toMatch(/Час Києва \(UTC\+[23]\)/);
    expect(state.lastSavedUtc()).toBe(WEEKLY.updatedOnUtc);
    await expectNoAxeViolations(el);
  });

  it('adds a break and shows the save bar', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;

    click(fixture, byTestId(el, 'add-break-monday'));

    expect(times(el, 'monday')).toEqual(['09:00', '14:00', '15:00', '20:00']);
    expect(byTestId(el, 'save')).not.toBeNull();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
  });

  it('copies Monday to the weekdays only', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    click(fixture, byTestId(el, 'add-break-monday'));

    click(fixture, byTestId(el, 'copy-monday'));

    expect(times(el, 'wednesday')).toEqual(['09:00', '14:00', '15:00', '20:00']);
    expect(times(el, 'saturday')).toEqual(['09:00', '15:00']);
    expect(byTestId(el, 'day-sunday')?.textContent).toContain('Зачинено');
  });

  it('marks overlapping intervals and does not call the API', async () => {
    const overlapping: OpeningHours = {
      ...HOURS,
      weekly: {
        ...WEEKLY,
        days: WEEKLY.days.map((d) =>
          d.day === 'monday'
            ? {
                ...d,
                intervals: [
                  { start: '09:00', end: '14:00' },
                  { start: '13:00', end: '20:00' },
                ],
              }
            : d,
        ),
      },
    };
    const fixture = await render(overlapping);
    const el = fixture.nativeElement as HTMLElement;
    click(fixture, byTestId(el, 'copy-monday'));

    click(fixture, byTestId(el, 'save'));

    expect(api.saveWeekly).not.toHaveBeenCalled();
    expect(byTestId(el, 'day-monday')?.textContent).toContain('не можуть перетинатися');
    expect(byTestId(el, 'day-monday')?.querySelector('input[aria-invalid="true"]')).not.toBeNull();
    await expectNoAxeViolations(el);
  });

  it('saves the week with the loaded version', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    api.saveWeekly.mockResolvedValue({
      kind: 'ok',
      value: { ...WEEKLY, version: 'v2', updatedOnUtc: '2026-12-26T12:00:00Z' },
    });
    click(fixture, byTestId(el, 'add-break-monday'));

    click(fixture, byTestId(el, 'save'));
    await fixture.whenStable();
    fixture.detectChanges();

    const [days, version] = api.saveWeekly.mock.calls[0] as unknown as [
      { day: string; intervals: unknown[] }[],
      string,
    ];
    expect(version).toBe('v1');
    expect(days[0].intervals).toHaveLength(2);
    expect(state.lastSavedUtc()).toBe('2026-12-26T12:00:00Z');
    expect(byTestId(el, 'save')).toBeNull();
  });

  it('offers a typical week when no hours are set', async () => {
    const fixture = await render({ ...HOURS, weekly: null });
    const el = fixture.nativeElement as HTMLElement;
    expect(byTestId(el, 'weekly-not-set')).not.toBeNull();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    await expectNoAxeViolations(el);

    click(fixture, byTestId(el, 'typical-week'));

    expect(times(el, 'monday')).toEqual(['09:00', '18:00']);
    expect(byTestId(el, 'day-saturday')?.textContent).toContain('Зачинено');
    expect(byTestId(el, 'save')).not.toBeNull();
  });

  it('shows a retry after a failed load', async () => {
    const fixture = await render(null);
    expect(byTestId(fixture.nativeElement, 'hours-load-failed')).not.toBeNull();
  });

  it('works in English', async () => {
    TestBed.resetTestingModule();
    configure('en');
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    expect(byTestId(el, 'weekly-subtitle')?.textContent).toContain('Kyiv time');
    await expectNoAxeViolations(el);
  });

  it('shows a weekly conflict and keeps edits after a network error', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    click(fixture, byTestId(el, 'add-break-monday'));

    api.saveWeekly.mockResolvedValue({ kind: 'failed' });
    click(fixture, byTestId(el, 'save'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(byTestId(el, 'save-error')).not.toBeNull();
    expect(times(el, 'monday')).toHaveLength(4);

    api.saveWeekly.mockResolvedValue({ kind: 'conflict' });
    click(fixture, byTestId(el, 'save'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(byTestId(el, 'weekly-conflict')).not.toBeNull();
    await expectNoAxeViolations(el);

    api.get.mockResolvedValue({ kind: 'ok', value: HOURS });
    click(fixture, byTestId(el, 'weekly-load-latest'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(times(el, 'monday')).toEqual(['09:00', '20:00']);
    expect(byTestId(el, 'weekly-conflict')).toBeNull();
  });

  describe('exceptions', () => {
    const today = todayIn('Europe/Kyiv', new Date());
    const closedToday: ScheduleException = {
      id: 'e1',
      date: today,
      name: 'Санітарний день',
      closed: true,
      intervals: [],
      version: 'v1',
      updatedOnUtc: '2026-12-26T10:00:00Z',
    };
    const shortDay: ScheduleException = {
      id: 'e2',
      date: '2099-12-31',
      name: 'Скорочений день',
      closed: false,
      intervals: [{ start: '09:00', end: '14:00' }],
      version: 'v1',
      updatedOnUtc: '2026-12-26T10:00:00Z',
    };
    const past: ScheduleException = {
      ...closedToday,
      id: 'e0',
      date: '2020-01-07',
      name: 'Минуле',
    };

    afterEach(() =>
      document.querySelectorAll('.p-dialog-mask, .p-dialog').forEach((el) => el.remove()),
    );

    it('marks the calendar and lists upcoming exceptions in order', async () => {
      const fixture = await render({ ...HOURS, exceptions: [shortDay, past, closedToday] });
      const el = fixture.nativeElement as HTMLElement;

      expect(el.querySelector('.cal-day.closed')).not.toBeNull();
      const rows = Array.from(el.querySelectorAll('[data-testid^="exception-"]')).map(
        (row) => row.textContent,
      );
      expect(rows).toHaveLength(2);
      expect(rows[0]).toContain('Санітарний день');
      expect(rows[0]).toContain('Зачинено');
      expect(rows[1]).toContain('09:00–14:00');
      expect(el.textContent).not.toContain('Минуле');
      await expectNoAxeViolations(el);
    });

    it('shows an empty line when there are no exceptions', async () => {
      const el = (await render()).nativeElement as HTMLElement;
      expect(byTestId(el, 'no-exceptions')?.textContent).toContain('Винятків ще немає');
    });

    it('adds an exception through the dialog and lists it', async () => {
      const fixture = await render();
      const el = fixture.nativeElement as HTMLElement;
      api.createException.mockResolvedValue({ kind: 'ok', value: shortDay });

      click(fixture, byTestId(el, 'add-exception'));
      const name = document.querySelector('#exception-name') as HTMLInputElement;
      name.value = 'Скорочений день';
      name.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
      (document.querySelector('[data-testid="save-exception"]') as HTMLElement).click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(api.createException).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Скорочений день', date: today }),
      );
      expect(document.querySelector('[data-testid="exception-dialog"]')).toBeNull();
      expect(byTestId(el, 'exception-2099-12-31')).not.toBeNull();
      expect(state.lastSavedUtc()).toBe(shortDay.updatedOnUtc);
    });

    it('shows the duplicate-date error from the API in the dialog', async () => {
      const fixture = await render({ ...HOURS, exceptions: [shortDay] });
      const el = fixture.nativeElement as HTMLElement;
      api.updateException.mockResolvedValue({ kind: 'duplicate-date' });

      click(fixture, byTestId(el, 'exception-2099-12-31')!.querySelector('button'));
      (document.querySelector('[data-testid="save-exception"]') as HTMLElement).click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(api.updateException).toHaveBeenCalledWith('e2', expect.anything(), 'v1');
      expect(document.querySelector('[data-testid="exception-dialog"]')?.textContent).toContain(
        'На цю дату вже є виняток',
      );
    });

    it('deletes an exception', async () => {
      const fixture = await render({ ...HOURS, exceptions: [shortDay] });
      const el = fixture.nativeElement as HTMLElement;
      api.deleteException.mockResolvedValue({ kind: 'ok', value: null });

      click(fixture, byTestId(el, 'exception-2099-12-31')!.querySelector('button'));
      (document.querySelector('[data-testid="delete-exception"]') as HTMLElement).click();
      fixture.detectChanges();
      (document.querySelector('[data-testid="confirm-delete"]') as HTMLElement).click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(api.deleteException).toHaveBeenCalledWith('e2', 'v1');
      expect(byTestId(el, 'exception-2099-12-31')).toBeNull();
    });
  });
});
