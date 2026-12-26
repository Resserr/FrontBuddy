import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { expectNoAxeViolations } from '@testing/axe';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { NoAccessStateComponent } from './no-access-state.component';

describe('NoAccessStateComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NoAccessStateComponent, getTranslocoTestingModule()],
      providers: [provideRouter([]), providePrimeNG({ theme: 'none' })],
    });
  });

  it('shows the heading, the role and a link home', async () => {
    const fixture = TestBed.createComponent(NoAccessStateComponent);
    fixture.componentRef.setInput('headingKey', 'states.noAccess.sectionTitle');
    fixture.componentRef.setInput('roleKey', 'roles.receptionist');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain('Цей розділ для власника');
    expect(el.textContent).toContain('Ваша роль — «Рецепція»');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/');
    await expectNoAxeViolations(el);
  });
});
