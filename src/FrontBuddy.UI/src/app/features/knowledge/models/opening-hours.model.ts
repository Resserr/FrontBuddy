/** `GET /api/v1/knowledge/hours` (contracts/knowledge-api.md). */
export type Weekday =
  'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export const WEEKDAYS: readonly Weekday[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export interface Interval {
  readonly start: string;
  readonly end: string;
}

export interface DaySchedule {
  readonly day: Weekday;
  readonly closed: boolean;
  readonly intervals: readonly Interval[];
}

export interface WeeklySchedule {
  readonly days: readonly DaySchedule[];
  readonly version: string | null;
  readonly updatedOnUtc: string;
}

export interface ScheduleException {
  readonly id: string;
  /** `yyyy-MM-dd` in the clinic's time zone. */
  readonly date: string;
  readonly name: string;
  readonly closed: boolean;
  readonly intervals: readonly Interval[];
  readonly version: string | null;
  readonly updatedOnUtc: string;
}

export interface OpeningHours {
  /** IANA id, e.g. `Europe/Kyiv`. */
  readonly timeZone: string;
  readonly weekly: WeeklySchedule | null;
  readonly exceptions: readonly ScheduleException[];
}

/** Editable form state for one interval / day (Signal Forms model). */
export interface IntervalForm {
  start: string;
  end: string;
}

export interface DayForm {
  day: Weekday;
  open: boolean;
  intervals: IntervalForm[];
}

export interface WeeklyForm {
  days: DayForm[];
}

export function toWeeklyForm(weekly: WeeklySchedule): WeeklyForm {
  return {
    days: WEEKDAYS.map((day) => {
      const schedule = weekly.days.find((d) => d.day === day);
      return {
        day,
        open: !!schedule && !schedule.closed,
        intervals: (schedule?.intervals ?? []).map((i) => ({ start: i.start, end: i.end })),
      };
    }),
  };
}

export function fromWeeklyForm(form: WeeklyForm): DaySchedule[] {
  return form.days.map((day) => ({
    day: day.day,
    closed: !day.open,
    intervals: day.open ? day.intervals.map((i) => ({ start: i.start, end: i.end })) : [],
  }));
}

/** Body of a create/update exception request. */
export interface ExceptionInput {
  readonly date: string;
  readonly name: string;
  readonly closed: boolean;
  readonly intervals: readonly Interval[];
}

/** Editable form state of the exception dialog. */
export interface ExceptionForm {
  date: Date | null;
  name: string;
  closed: boolean;
  intervals: IntervalForm[];
}

/** Local calendar date → `yyyy-MM-dd` (the date picker works in local midnight dates). */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `yyyy-MM-dd` → local midnight date for the date picker. */
export function fromIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}
