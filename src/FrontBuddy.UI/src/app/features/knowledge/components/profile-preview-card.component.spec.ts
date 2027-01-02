import { TestBed } from '@angular/core/testing';
import { expectNoAxeViolations } from '@testing/axe';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ProfilePreviewCardComponent } from './profile-preview-card.component';

describe('ProfilePreviewCardComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfilePreviewCardComponent, getTranslocoTestingModule()],
    });
  });

  function render(values: { city?: string; address?: string; mapLink?: string; phone?: string }) {
    const fixture = TestBed.createComponent(ProfilePreviewCardComponent);
    for (const [key, value] of Object.entries(values)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('builds the answer from the values on screen', async () => {
    const el = render({
      city: 'Тернопіль',
      address: 'вул. Руська, 18',
      mapLink: 'https://maps.app.goo.gl/x',
      phone: '+380352521470',
    });
    const answer = el.querySelector('[data-testid="preview-answer"]')!;
    expect(answer.textContent).toContain('Тернопіль, вул. Руська, 18');
    expect(answer.textContent).toContain('+380 35 252 14 70');
    expect(answer.querySelector('a')?.getAttribute('href')).toBe('https://maps.app.goo.gl/x');
    await expectNoAxeViolations(el);
  });

  it('hides the map link when it is not valid', () => {
    const el = render({ city: 'Тернопіль', address: 'вул. Руська, 18', mapLink: 'http://x' });
    expect(el.querySelector('a')).toBeNull();
  });

  it('asks for the address and phone when they are empty', () => {
    const el = render({});
    expect(el.textContent).toContain('Заповніть адресу й телефон');
  });
});
