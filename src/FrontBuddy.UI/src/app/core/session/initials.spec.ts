import { firstName, initials } from './initials';

describe('initials', () => {
  it.each([
    ['Dev Admin', 'DA'],
    ['Стоматологія Посмішка', 'СП'],
    ['Ліра', 'ЛІ'],
    ['  Dev   Clinic   Ternopil ', 'DC'],
    ['', ''],
  ])('%s → %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('firstName', () => {
  it('returns the first word', () => {
    expect(firstName(' Наталія Гнатюк')).toBe('Наталія');
    expect(firstName('')).toBe('');
  });
});
