import { TranslocoTestingModule, TranslocoTestingOptions } from '@jsverse/transloco';
import en from '../../public/i18n/en.json';
import uk from '../../public/i18n/uk.json';

/** Transloco with the real uk/en files, preloaded, for component specs. */
export function getTranslocoTestingModule(options: TranslocoTestingOptions = {}) {
  return TranslocoTestingModule.forRoot({
    langs: { uk, en },
    translocoConfig: { availableLangs: ['uk', 'en'], defaultLang: 'uk', fallbackLang: 'en' },
    preloadLangs: true,
    ...options,
  });
}
