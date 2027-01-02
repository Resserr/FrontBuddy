import { HttpErrorResponse } from '@angular/common/http';
import { readFieldErrors, readProblemCode } from './problem-details';

describe('readProblemCode', () => {
  it('returns the code of a ProblemDetails body', () => {
    const error = new HttpErrorResponse({ status: 403, error: { code: 'User.NotActive' } });
    expect(readProblemCode(error)).toBe('User.NotActive');
  });

  it.each([null, '', 'text', { code: 5 }, { title: 'x' }])('returns null for %#', (body) => {
    expect(readProblemCode(new HttpErrorResponse({ status: 403, error: body }))).toBeNull();
  });
});

describe('readFieldErrors', () => {
  it('returns the field errors of a validation body', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        code: 'Validation.Failed',
        errors: [
          { field: 'receptionPhone', code: 'Phone.Invalid' },
          { field: 'mapLink', code: 'Link.NotHttps' },
        ],
      },
    });
    expect(readFieldErrors(error)).toEqual([
      { field: 'receptionPhone', code: 'Phone.Invalid' },
      { field: 'mapLink', code: 'Link.NotHttps' },
    ]);
  });

  it('skips malformed items', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errors: [{ field: 'a', code: 'B' }, { field: 1 }, null, 'x'] },
    });
    expect(readFieldErrors(error)).toEqual([{ field: 'a', code: 'B' }]);
  });

  it.each([null, '', { errors: 'x' }, { title: 'x' }])('returns [] for %#', (body) => {
    expect(readFieldErrors(new HttpErrorResponse({ status: 400, error: body }))).toEqual([]);
  });
});
