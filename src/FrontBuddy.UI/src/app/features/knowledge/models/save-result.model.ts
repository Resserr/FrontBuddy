import { FieldError } from '@core/http/problem-details';

/** Outcome of a knowledge save, so components never read `HttpErrorResponse` (contracts/ui-routes.md). */
export type SaveResult<T> =
  | { readonly kind: 'ok'; readonly value: T }
  | { readonly kind: 'validation'; readonly errors: readonly FieldError[] }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'duplicate-date' }
  | { readonly kind: 'not-found' }
  | { readonly kind: 'failed' };

/** Outcome of a knowledge load. 401/403 are handled globally by the API error interceptor. */
export type LoadResult<T> =
  { readonly kind: 'ok'; readonly value: T } | { readonly kind: 'failed' };
