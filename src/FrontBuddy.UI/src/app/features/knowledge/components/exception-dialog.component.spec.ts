import { TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ExceptionInput, ScheduleException } from '../models/opening-hours.model';
import { ExceptionDialogComponent } from './exception-dialog.component';

const EXISTING: ScheduleException = {
  id: 'e1',
  date: '2027-12-31',
  name: 'Скорочений день',
  closed: false,
  intervals: [{ start: '09:00', end: '14:00' }],
  version: 'v1',
  updatedOnUtc: '2026-12-26T10:00:00Z',
};

describe('ExceptionDialogComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ExceptionDialogComponent, getTranslocoTestingModule()],
      providers: [providePrimeNG({ theme: 'none' })],
    });
  });

  function render(
    inputs: Partial<{
      exception: ScheduleException | null;
      presetDate: string;
      serverErrors: Record<string, string>;
      conflict: boolean;
    }> = {},
  ) {
    const fixture = TestBed.createComponent(ExceptionDialogComponent);
    fixture.componentRef.setInput('today', '2027-01-10');
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return fixture;
  }

  const body = () =>
    document.querySelector('[data-testid="exception-dialog"]')!.closest('.p-dialog') as HTMLElement;
  const byTestId = (id: string) =>
    document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const nameInput = () => document.querySelector('#exception-name') as HTMLInputElement;

  afterEach(() =>
    document.querySelectorAll('.p-dialog-mask, .p-dialog').forEach((el) => el.remove()),
  );

  it('adds a closed exception for the preset date', () => {
    const fixture = render({ presetDate: '2027-01-15' });
    const saved: ExceptionInput[] = [];
    fixture.componentInstance.save.subscribe((value) => saved.push(value));

    expect(body().textContent).toContain('Новий виняток');
    nameInput().value = 'Санітарний день';
    nameInput().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.dirty()).toBe(true);
    byTestId('save-exception')!.click();

    expect(saved).toEqual([
      { date: '2027-01-15', name: 'Санітарний день', closed: true, intervals: [] },
    ]);
  });

  it('requires a name before saving', () => {
    const fixture = render();
    const save = vi.fn();
    fixture.componentInstance.save.subscribe(save);

    byTestId('save-exception')!.click();
    fixture.detectChanges();

    expect(save).not.toHaveBeenCalled();
    expect(body().textContent).toContain('Обовʼязкове поле');
  });

  it('edits an exception with different hours and asks twice before deleting', () => {
    const fixture = render({ exception: EXISTING });
    const saved: ExceptionInput[] = [];
    const deleted = vi.fn();
    fixture.componentInstance.save.subscribe((value) => saved.push(value));
    fixture.componentInstance.delete.subscribe(deleted);

    expect(body().textContent).toContain('Редагувати виняток');
    expect(nameInput().value).toBe('Скорочений день');
    byTestId('save-exception')!.click();
    expect(saved[0]).toEqual({
      date: '2027-12-31',
      name: 'Скорочений день',
      closed: false,
      intervals: [{ start: '09:00', end: '14:00' }],
    });

    byTestId('delete-exception')!.click();
    fixture.detectChanges();
    expect(deleted).not.toHaveBeenCalled();
    byTestId('confirm-delete')!.click();
    expect(deleted).toHaveBeenCalled();
  });

  it('shows the duplicate-date error and the conflict message from the API', () => {
    render({ serverErrors: { date: 'ScheduleException.DuplicateDate' }, conflict: true });

    expect(body().textContent).toContain('На цю дату вже є виняток');
    expect(byTestId('exception-conflict')).not.toBeNull();
  });
});
