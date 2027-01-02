import { WeeklyForm } from '../models/opening-hours.model';
import {
  addBreak,
  checkDay,
  copyMondayToWeekdays,
  parseTime,
  timelineSegments,
  todayIn,
  typicalWeek,
  utcOffset,
  weekdayName,
} from './hours';

describe('hours helpers', () => {
  it('parses HH:mm in 5-minute steps', () => {
    expect(parseTime('09:00')).toBe(540);
    expect(parseTime('24:00')).toBe(1440);
    expect(parseTime('09:03')).toBeNull();
    expect(parseTime('9:00')).toBeNull();
    expect(parseTime('24:05')).toBeNull();
    expect(parseTime('__:__')).toBeNull();
  });

  it('checks a day like the API', () => {
    expect(checkDay(true, [{ start: '09:00', end: '20:00' }])).toEqual([]);
    expect(checkDay(true, [{ start: '13:00', end: '00:00' }])).toEqual([]);
    expect(checkDay(false, [])).toEqual([]);
    expect(checkDay(true, [])).toEqual([{ index: -1, code: 'Hours.OpenDayEmpty' }]);
    expect(
      checkDay(true, [
        { start: '09:00', end: '14:00' },
        { start: '13:00', end: '20:00' },
      ]),
    ).toEqual([{ index: 1, code: 'Hours.Overlap' }]);
    expect(
      checkDay(true, [
        { start: '09:00', end: '13:00' },
        { start: '13:00', end: '20:00' },
      ]),
    ).toEqual([{ index: 1, code: 'Hours.Overlap' }]);
    expect(
      checkDay(true, [
        { start: '09:03', end: '10:00' },
        { start: '12:00', end: '11:00' },
      ]),
    ).toEqual([
      { index: 0, code: 'Hours.InvalidTime' },
      { index: 1, code: 'Hours.EndBeforeStart' },
    ]);
    expect(
      checkDay(
        true,
        Array.from({ length: 5 }, () => ({ start: '09:00', end: '10:00' })),
      ),
    ).toEqual([{ index: -1, code: 'Hours.TooMany' }]);
  });

  it('copies Monday to Tuesday–Friday only', () => {
    const week: WeeklyForm = typicalWeek();
    week.days[0] = { day: 'monday', open: true, intervals: [{ start: '08:00', end: '12:00' }] };
    week.days[5] = { day: 'saturday', open: true, intervals: [{ start: '10:00', end: '14:00' }] };

    const copied = copyMondayToWeekdays(week);

    expect(copied.days.slice(1, 5).every((d) => d.intervals[0].start === '08:00')).toBe(true);
    expect(copied.days[5].intervals[0].start).toBe('10:00');
    expect(copied.days[6].open).toBe(false);
    copied.days[1].intervals[0].start = '07:00';
    expect(copied.days[0].intervals[0].start).toBe('08:00');
  });

  it('builds the typical week', () => {
    const week = typicalWeek();
    expect(week.days.map((d) => d.open)).toEqual([true, true, true, true, true, false, false]);
    expect(week.days[0].intervals).toEqual([{ start: '09:00', end: '18:00' }]);
  });

  it('adds a one-hour break in the middle of the last interval', () => {
    const day = addBreak({
      day: 'monday',
      open: true,
      intervals: [{ start: '09:00', end: '20:00' }],
    });
    expect(day.intervals).toEqual([
      { start: '09:00', end: '14:00' },
      { start: '15:00', end: '20:00' },
    ]);
  });

  it('places intervals on the 06–24 timeline', () => {
    expect(timelineSegments([{ start: '09:00', end: '20:00' }])).toEqual([
      { left: 16.7, right: 22.2 },
    ]);
    expect(timelineSegments([{ start: '04:00', end: '07:00' }])).toEqual([
      { left: 0, right: 94.4 },
    ]);
    expect(timelineSegments([{ start: 'xx', end: '20:00' }])).toEqual([]);
  });

  it('formats the offset and today in the clinic time zone', () => {
    const winter = new Date('2027-01-15T23:30:00Z');
    expect(utcOffset('Europe/Kyiv', winter)).toBe('UTC+2');
    expect(utcOffset('Europe/Kyiv', new Date('2027-07-15T12:00:00Z'))).toBe('UTC+3');
    expect(utcOffset('UTC', winter)).toBe('UTC');
    expect(todayIn('Europe/Kyiv', winter)).toBe('2027-01-16');
  });

  it('names weekdays in the UI language', () => {
    expect(weekdayName(0, 'uk')).toBe('Понеділок');
    expect(weekdayName(6, 'en')).toBe('Sunday');
    expect(weekdayName(0, 'uk', 'short')).toBe('Пн');
  });
});
