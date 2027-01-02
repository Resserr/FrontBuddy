import { formatTimeAgo, TimeAgoPipe } from './time-ago.pipe';

describe('formatTimeAgo', () => {
  const now = Date.parse('2026-12-26T10:00:00Z');

  it('says "now" under a minute', () => {
    expect(formatTimeAgo('2026-12-26T09:59:30Z', now, 'en')).toBe('now');
    expect(formatTimeAgo('2026-12-26T09:59:30Z', now, 'uk')).toBe('зараз');
  });

  it('counts minutes, hours and days', () => {
    expect(formatTimeAgo('2026-12-26T09:58:00Z', now, 'en')).toBe('2 min. ago');
    expect(formatTimeAgo('2026-12-26T09:58:00Z', now, 'uk')).toBe('2 хв тому');
    expect(formatTimeAgo('2026-12-26T07:00:00Z', now, 'en')).toBe('3 hr. ago');
    expect(formatTimeAgo('2026-12-23T10:00:00Z', now, 'en')).toBe('3 days ago');
  });

  it('returns empty text for no timestamp', () => {
    expect(new TimeAgoPipe().transform(null, now, 'en')).toBe('');
  });
});
