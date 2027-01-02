import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { UiLanguageService } from './ui-language.service';

describe('UiLanguageService', () => {
  let service: UiLanguageService;
  let transloco: TranslocoService;
  let doc: Document;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [getTranslocoTestingModule()] });
    service = TestBed.inject(UiLanguageService);
    transloco = TestBed.inject(TranslocoService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => localStorage.clear());

  it('setLang updates Transloco, <html lang> and storage', () => {
    service.setLang('en');
    expect(service.lang()).toBe('en');
    expect(transloco.getActiveLang()).toBe('en');
    expect(doc.documentElement.lang).toBe('en');
    expect(localStorage.getItem('fb.uiLang')).toBe('en');
  });

  it('restore applies the saved language', () => {
    localStorage.setItem('fb.uiLang', 'en');
    service.restore();
    expect(service.lang()).toBe('en');
    expect(transloco.getActiveLang()).toBe('en');
  });

  it('restore falls back to uk for missing or invalid values without writing storage', () => {
    localStorage.setItem('fb.uiLang', 'de');
    service.restore();
    expect(service.lang()).toBe('uk');
    expect(doc.documentElement.lang).toBe('uk');
    expect(localStorage.getItem('fb.uiLang')).toBe('de');
  });
});

describe('calendarTranslation', () => {
  it('names months and days in the UI language, Monday first', async () => {
    const { calendarTranslation } = await import('./ui-language.service');
    const uk = calendarTranslation('uk');
    expect(uk.firstDayOfWeek).toBe(1);
    expect(uk.monthNames[10]).toBe('Листопад');
    expect(uk.dayNamesMin[1]).toBe('Пн');
    expect(calendarTranslation('en').monthNames[0]).toBe('January');
  });
});
