import { TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { expectNoAxeViolations } from '@testing/axe';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { SaveBarComponent } from './save-bar.component';

describe('SaveBarComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SaveBarComponent, getTranslocoTestingModule()],
      providers: [providePrimeNG({ theme: 'none' })],
    });
  });

  function render(error: 'network' | null = null) {
    const fixture = TestBed.createComponent(SaveBarComponent);
    fixture.componentRef.setInput('error', error);
    fixture.detectChanges();
    return fixture;
  }

  it('emits save and discard', async () => {
    const fixture = render();
    const save = vi.fn();
    const discard = vi.fn();
    fixture.componentInstance.save.subscribe(save);
    fixture.componentInstance.discard.subscribe(discard);
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('[data-testid="save"]') as HTMLButtonElement).click();
    (el.querySelector('[data-testid="discard"]') as HTMLButtonElement).click();

    expect(save).toHaveBeenCalledTimes(1);
    expect(discard).toHaveBeenCalledTimes(1);
    expect(el.textContent).toContain('Зберегти');
    expect(el.textContent).toContain('Скасувати зміни');
    await expectNoAxeViolations(el);
  });

  it('shows the error and turns Save into Retry after a failed save', () => {
    const el = render('network').nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="save-error"]')?.textContent).toContain(
      'Не вдалося зберегти',
    );
    expect(el.querySelector('[data-testid="save"]')?.textContent).toContain('Повторити');
  });
});
