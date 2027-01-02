import { DOCUMENT, inject, Service, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { PrimeNG } from 'primeng/config';
import { DEFAULT_UI_LANGUAGE, isUiLanguage, UiLanguage } from './ui-languages';

const STORAGE_KEY = 'fb.uiLang';

/** Staff UI language (uk/en). Not the patient or clinic language. */
@Service()
export class UiLanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly primeng = inject(PrimeNG, { optional: true });

  private readonly current = signal<UiLanguage>(DEFAULT_UI_LANGUAGE);
  readonly lang = this.current.asReadonly();

  /** Applies the saved UI language, if any. Called once at startup. */
  restore(): void {
    this.setLang(this.readStored() ?? DEFAULT_UI_LANGUAGE, false);
  }

  setLang(lang: UiLanguage, persist = true): void {
    this.current.set(lang);
    this.transloco.setActiveLang(lang);
    this.document.documentElement.lang = lang;
    this.primeng?.setTranslation(calendarTranslation(lang));
    if (persist) {
      this.storage()?.setItem(STORAGE_KEY, lang);
    }
  }

  private readStored(): UiLanguage | null {
    const stored = this.storage()?.getItem(STORAGE_KEY);
    return isUiLanguage(stored) ? stored : null;
  }

  private storage(): Storage | null {
    try {
      return this.document.defaultView?.localStorage ?? null;
    } catch {
      return null;
    }
  }
}

/** Month and weekday names for PrimeNG date pickers, from `Intl`; weeks start on Monday. */
export function calendarTranslation(lang: UiLanguage) {
  const month = (index: number, style: 'long' | 'short') =>
    capitalise(
      new Intl.DateTimeFormat(lang, { month: style, timeZone: 'UTC' }).format(
        new Date(Date.UTC(2024, index, 1)),
      ),
    );
  // 2024-01-07 was a Sunday: PrimeNG day name arrays start on Sunday.
  const day = (index: number, style: 'long' | 'short' | 'narrow') =>
    capitalise(
      new Intl.DateTimeFormat(lang, { weekday: style, timeZone: 'UTC' }).format(
        new Date(Date.UTC(2024, 0, 7 + index)),
      ),
    );
  const months = Array.from({ length: 12 }, (_, i) => i);
  const days = Array.from({ length: 7 }, (_, i) => i);
  return {
    firstDayOfWeek: 1,
    monthNames: months.map((i) => standaloneMonth(lang, i)),
    monthNamesShort: months.map((i) => month(i, 'short')),
    dayNames: days.map((i) => day(i, 'long')),
    dayNamesShort: days.map((i) => day(i, 'short')),
    dayNamesMin: days.map((i) => day(i, 'short')),
  };
}

/** Nominative month name ("Листопад", not "листопада"), as a calendar header shows it. */
function standaloneMonth(lang: UiLanguage, index: number): string {
  const parts = new Intl.DateTimeFormat(lang, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).formatToParts(new Date(Date.UTC(2024, index, 1)));
  return capitalise(parts.find((part) => part.type === 'month')?.value ?? '');
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
