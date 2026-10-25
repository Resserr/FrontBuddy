import { DOCUMENT, inject, Service, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { DEFAULT_UI_LANGUAGE, isUiLanguage, UiLanguage } from './ui-languages';

const STORAGE_KEY = 'fb.uiLang';

/** Staff UI language (uk/en). Not the patient or clinic language. */
@Service()
export class UiLanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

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
