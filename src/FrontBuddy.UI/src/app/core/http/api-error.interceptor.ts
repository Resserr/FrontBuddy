import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { MessageService } from 'primeng/api';
import { catchError, throwError } from 'rxjs';
import { safeReturnUrl } from '@core/auth/return-url';
import { PageAccessService } from '@core/session/page-access.service';
import { SessionService } from '@core/session/session.service';
import { isApiUrl, NO_CLINIC } from './http-context';
import { PROBLEM_CODES, readProblemCode } from './problem-details';

/**
 * Reacts to API errors on clinic-scoped calls (contracts/api-usage.md, "Any other call").
 * `/me` is excluded: MeApi maps its responses. Errors are always rethrown and never logged.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url) || req.context.get(NO_CLINIC)) {
    return next(req);
  }
  const router = inject(Router);
  const session = inject(SessionService);
  const pageAccess = inject(PageAccessService);
  const messages = inject(MessageService, { optional: true });
  const transloco = inject(TranslocoService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        const code = readProblemCode(error);
        if (error.status === 401) {
          const returnUrl = safeReturnUrl(router.url);
          session.expired();
          void router.navigate(['/sign-in'], {
            queryParams: { reason: 'expired', ...(returnUrl ? { returnUrl } : {}) },
          });
        } else if (error.status === 403 && code === PROBLEM_CODES.clinicNotAccessible) {
          void session.clinicLost();
        } else if (error.status === 403) {
          pageAccess.deny();
        } else if (error.status === 400 && code === PROBLEM_CODES.clinicHeaderInvalid) {
          messages?.add({
            severity: 'error',
            summary: transloco.translate('states.error.title'),
            detail: transloco.translate('states.error.text'),
          });
        }
      }
      return throwError(() => error);
    }),
  );
};
