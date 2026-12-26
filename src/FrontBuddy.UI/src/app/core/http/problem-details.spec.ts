import { HttpErrorResponse } from '@angular/common/http';
import { readProblemCode } from './problem-details';

describe('readProblemCode', () => {
  it('returns the code of a ProblemDetails body', () => {
    const error = new HttpErrorResponse({ status: 403, error: { code: 'User.NotActive' } });
    expect(readProblemCode(error)).toBe('User.NotActive');
  });

  it.each([null, '', 'text', { code: 5 }, { title: 'x' }])('returns null for %#', (body) => {
    expect(readProblemCode(new HttpErrorResponse({ status: 403, error: body }))).toBeNull();
  });
});
