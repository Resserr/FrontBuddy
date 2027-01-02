import { DayForm, IntervalForm, WEEKDAYS, WeeklyForm } from '../models/opening-hours.model';

/**
 * Pure helpers for the Hours tab. The checks mirror the API's codes for immediate feedback; the API
 * stays the authority (research R12).
 */
export const MAX_INTERVALS = 4;
export const MINUTES_PER_DAY = 24 * 60;
const STEP = 5;
const TIMELINE_START = 6 * 60;

/** `HH:mm` → minutes; `24:00` allowed. null when malformed or not on a 5-minute step. */
export function parseTime(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes !== 0) || minutes % STEP !== 0) {
    return null;
  }
  return hours * 60 + minutes;
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** An end of `00:00` means midnight at the end of the day, as the API reads it. */
function endMinutes(value: string): number | null {
  const minutes = parseTime(value);
  return minutes === 0 ? MINUTES_PER_DAY : minutes;
}

export interface IntervalError {
  /** Interval index, or -1 for the whole day. */
  readonly index: number;
  readonly code: string;
}

/** The same rules and codes as the API's `DailyHours` (data-model.md). */
export function checkDay(open: boolean, intervals: readonly IntervalForm[]): IntervalError[] {
  if (!open) {
    return [];
  }
  if (intervals.length === 0) {
    return [{ index: -1, code: 'Hours.OpenDayEmpty' }];
  }
  if (intervals.length > MAX_INTERVALS) {
    return [{ index: -1, code: 'Hours.TooMany' }];
  }
  const errors: IntervalError[] = [];
  const parsed: { index: number; start: number; end: number }[] = [];
  intervals.forEach((interval, index) => {
    const start = parseTime(interval.start);
    const end = endMinutes(interval.end);
    if (start === null || start === MINUTES_PER_DAY || end === null) {
      errors.push({ index, code: 'Hours.InvalidTime' });
    } else if (end <= start) {
      errors.push({ index, code: 'Hours.EndBeforeStart' });
    } else {
      parsed.push({ index, start, end });
    }
  });
  parsed.sort((a, b) => a.start - b.start);
  for (let i = 1; i < parsed.length; i++) {
    if (parsed[i].start <= parsed[i - 1].end) {
      errors.push({ index: Math.max(parsed[i].index, parsed[i - 1].index), code: 'Hours.Overlap' });
    }
  }
  return errors;
}

export function copyMondayToWeekdays(form: WeeklyForm): WeeklyForm {
  const monday = form.days[0];
  return {
    days: form.days.map((day, index) =>
      index >= 1 && index <= 4
        ? { ...day, open: monday.open, intervals: monday.intervals.map((i) => ({ ...i })) }
        : day,
    ),
  };
}

/** Mon–Fri 09:00–18:00, Sat–Sun closed (spec US2 scenario 6). */
export function typicalWeek(): WeeklyForm {
  return {
    days: WEEKDAYS.map((day, index) => ({
      day,
      open: index < 5,
      intervals: index < 5 ? [{ start: '09:00', end: '18:00' }] : [],
    })),
  };
}

/** The interval a day gets when it is switched on with none: 09:00–18:00. */
export function defaultInterval(): IntervalForm {
  return { start: '09:00', end: '18:00' };
}

/**
 * Splits the last interval of a day around its middle with a one-hour break
 * (09:00–20:00 → 09:00–14:00 + 15:00–20:00), rounded to 5 minutes. Without a valid interval to split,
 * adds the default one.
 */
export function addBreak(day: DayForm): DayForm {
  const last = day.intervals.at(-1);
  const start = last ? parseTime(last.start) : null;
  const end = last ? endMinutes(last.end) : null;
  if (!last || start === null || end === null || end - start < 3 * 60) {
    return { ...day, open: true, intervals: [...day.intervals, nextInterval(day)] };
  }
  const middle = Math.round((start + end) / 2 / STEP) * STEP;
  const breakStart = middle - 30;
  const breakEnd = middle + 30;
  return {
    ...day,
    intervals: [
      ...day.intervals.slice(0, -1),
      { start: last.start, end: formatTime(breakStart) },
      { start: formatTime(breakEnd), end: last.end },
    ],
  };
}

function nextInterval(day: DayForm): IntervalForm {
  const last = day.intervals.at(-1);
  const end = last ? endMinutes(last.end) : null;
  if (end !== null && end <= MINUTES_PER_DAY - 120) {
    return { start: formatTime(end + 60), end: formatTime(Math.min(end + 120, MINUTES_PER_DAY)) };
  }
  return defaultInterval();
}

export interface TimelineSegment {
  readonly left: number;
  readonly right: number;
}

/** Percent offsets of each valid interval on the 06:00–24:00 timeline, clipped to it. */
export function timelineSegments(intervals: readonly IntervalForm[]): TimelineSegment[] {
  const span = MINUTES_PER_DAY - TIMELINE_START;
  return intervals.flatMap((interval) => {
    const start = parseTime(interval.start);
    const end = endMinutes(interval.end);
    if (start === null || end === null || end <= start) {
      return [];
    }
    const from = Math.max(start, TIMELINE_START);
    const to = Math.min(end, MINUTES_PER_DAY);
    if (to <= from) {
      return [];
    }
    const pct = (m: number) => Math.round(((m - TIMELINE_START) / span) * 1000) / 10;
    return [{ left: pct(from), right: Math.round((100 - pct(to)) * 10) / 10 }];
  });
}

/** `UTC+2` style offset of a time zone at a moment, from `Intl` (`GMT+2` → `UTC+2`). */
export function utcOffset(timeZone: string, at: Date): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value;
    if (!part) {
      return 'UTC';
    }
    return part === 'GMT' || part === 'GMT+0' ? 'UTC' : part.replace('GMT', 'UTC');
  } catch {
    return 'UTC';
  }
}

/** `yyyy-MM-dd` of "today" in the clinic's time zone. */
export function todayIn(timeZone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/** Localised weekday name for a day of the week (Monday = index 0). */
export function weekdayName(index: number, lang: string, style: 'long' | 'short' = 'long'): string {
  // 2024-01-01 was a Monday.
  const date = new Date(Date.UTC(2024, 0, 1 + index));
  const name = new Intl.DateTimeFormat(lang, { weekday: style, timeZone: 'UTC' }).format(date);
  return name.charAt(0).toUpperCase() + name.slice(1);
}
