import { TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { TERNOPIL } from '@testing/session-fixtures';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ClinicCardComponent } from './clinic-card.component';

describe('ClinicCardComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ClinicCardComponent, getTranslocoTestingModule()],
      providers: [providePrimeNG({ theme: 'none' })],
    });
  });

  function render(lastUsed: boolean) {
    const fixture = TestBed.createComponent(ClinicCardComponent);
    fixture.componentRef.setInput('membership', TERNOPIL);
    fixture.componentRef.setInput('lastUsed', lastUsed);
    fixture.detectChanges();
    return fixture;
  }

  it('shows initials, name, role and open', () => {
    const el: HTMLElement = render(false).nativeElement;
    expect(el.textContent).toContain('DC');
    expect(el.textContent).toContain('Dev Clinic Ternopil');
    expect(el.textContent).toContain('Власник');
    expect(el.textContent).toContain('Відкрити');
    expect(el.querySelector('[data-testid="clinic-last-used"]')).toBeNull();
  });

  it('marks the last used clinic and emits open on click', () => {
    const fixture = render(true);
    const open = vi.fn();
    fixture.componentInstance.open.subscribe(open);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="clinic-last-used"]')?.textContent).toContain('Остання');
    el.querySelector('button')?.click();
    expect(open).toHaveBeenCalled();
  });
});
