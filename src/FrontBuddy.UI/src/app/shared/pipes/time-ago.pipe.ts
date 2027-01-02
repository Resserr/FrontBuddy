import { Pipe, PipeTransform } from '@angular/core';

/**
 * "2 хв тому" / "2 min. ago" for an ISO timestamp. Pure: the caller passes the current time
 * (e.g. a ticking signal) and the UI language, so the text refreshes without an impure pipe.
 */
@Pipe({ name: 'timeAgo' })
export class TimeAgoPipe implements PipeTransform {
  transform(iso: string | null | undefined, now: number, lang: string): string {
    return iso ? formatTimeAgo(iso, now, lang) : '';
  }
}

export function formatTimeAgo(iso: string, now: number, lang: string): string {
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style: 'short' });
  const seconds = Math.round((Date.parse(iso) - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) {
    return format.format(0, 'second');
  }
  if (abs < 3600) {
    return format.format(Math.round(seconds / 60), 'minute');
  }
  if (abs < 86400) {
    return format.format(Math.round(seconds / 3600), 'hour');
  }
  return format.format(Math.round(seconds / 86400), 'day');
}
