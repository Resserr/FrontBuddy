import { safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it.each(['/conversations', '/settings/telegram?x=1', '/bookings#top'])('accepts %s', (url) => {
    expect(safeReturnUrl(url)).toBe(url);
  });

  it.each([
    null,
    '',
    'conversations',
    '//evil.example',
    'https://evil.example',
    '/\\evil.example',
    '/sign-in',
    '/sign-in?reason=expired',
    '/clinics',
    '/account/unavailable',
  ])('rejects %s', (url) => {
    expect(safeReturnUrl(url)).toBeNull();
  });
});
