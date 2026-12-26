const AUTH_PATHS = ['/sign-in', '/clinics', '/account'];

/**
 * Accepts only in-app paths (one leading slash, no scheme or protocol-relative URL) that are
 * not sign-in, picker or account pages. Prevents open redirects.
 */
export function safeReturnUrl(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return null;
  }
  const path = value.split(/[?#]/)[0];
  if (AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    return null;
  }
  return value;
}
