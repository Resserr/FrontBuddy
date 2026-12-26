import en from '../../../../public/i18n/en.json';
import uk from '../../../../public/i18n/uk.json';
import devEn from '../../../../public/i18n/dev/en.json';
import devUk from '../../../../public/i18n/dev/uk.json';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

function leaves(value: unknown): unknown[] {
  return typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(leaves)
    : [value];
}

describe('translations', () => {
  it.each([
    ['app', uk, en],
    ['dev scope', devUk, devEn],
  ])('%s: uk and en have the same keys and no empty texts', (_name, a, b) => {
    expect(keys(a).sort()).toEqual(keys(b).sort());
    for (const text of [...leaves(a), ...leaves(b)]) {
      expect(typeof text === 'string' && text.trim().length > 0).toBe(true);
    }
  });
});
