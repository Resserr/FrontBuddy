import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { SessionService } from '@core/session/session.service';
import { expectNoAxeViolations } from '@testing/axe';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { ClinicProfile } from '../models/profile.model';
import { LoadResult, SaveResult } from '../models/save-result.model';
import { KnowledgeStateService } from '../services/knowledge-state.service';
import { ProfileApiService } from '../services/profile-api.service';
import { ProfileTabComponent } from './profile-tab.component';

const SAVED: ClinicProfile = {
  clinicName: 'Стоматологія Посмішка',
  city: 'Тернопіль',
  address: 'вул. Руська, 18, 2 поверх',
  mapLink: 'https://maps.app.goo.gl/x',
  receptionPhone: '+380352521470',
  secondPhone: null,
  emergencyNumber: '103',
  urgentMessage: 'Зателефонуйте нам зараз.',
  privacyNoticeLink: 'https://posmishka.ua/privacy',
  version: 'v1',
  updatedOnUtc: '2026-12-26T10:00:00Z',
};

const NEVER_SAVED: ClinicProfile = {
  clinicName: 'Dev Clinic Lviv',
  city: null,
  address: null,
  mapLink: null,
  receptionPhone: null,
  secondPhone: null,
  emergencyNumber: '103',
  urgentMessage: null,
  privacyNoticeLink: null,
  version: null,
  updatedOnUtc: null,
};

describe('ProfileTabComponent', () => {
  let api: {
    get: ReturnType<typeof vi.fn<() => Promise<LoadResult<ClinicProfile>>>>;
    save: ReturnType<typeof vi.fn<() => Promise<SaveResult<ClinicProfile>>>>;
  };
  let session: { reload: ReturnType<typeof vi.fn> };
  let state: KnowledgeStateService;
  let messages: MessageService;

  function configure(lang: 'uk' | 'en') {
    api = { get: vi.fn(), save: vi.fn() };
    session = { reload: vi.fn().mockResolvedValue('ready') };
    TestBed.configureTestingModule({
      imports: [
        ProfileTabComponent,
        getTranslocoTestingModule({
          translocoConfig: {
            availableLangs: ['uk', 'en'],
            defaultLang: 'uk',
            reRenderOnLangChange: true,
          },
        }),
      ],
      providers: [
        providePrimeNG({ theme: 'none' }),
        MessageService,
        ConfirmationService,
        KnowledgeStateService,
        { provide: ProfileApiService, useValue: api },
        { provide: SessionService, useValue: session },
      ],
    });
    state = TestBed.inject(KnowledgeStateService);
    messages = TestBed.inject(MessageService);
    TestBed.inject(TranslocoService).setActiveLang(lang);
  }

  beforeEach(() => configure('uk'));

  async function render(profile: ClinicProfile | null = SAVED) {
    api.get.mockResolvedValue(profile ? { kind: 'ok', value: profile } : { kind: 'failed' });
    const fixture = TestBed.createComponent(ProfileTabComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  const q = <T extends Element = HTMLElement>(el: HTMLElement, selector: string) =>
    el.querySelector(selector) as T | null;
  const byTestId = (el: HTMLElement, id: string) => q(el, `[data-testid="${id}"]`);

  function type(
    fixture: { detectChanges(): void },
    input: HTMLInputElement | HTMLTextAreaElement,
    value: string,
  ) {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('shows the loaded profile, the Ready status and the last save time', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;

    expect(q<HTMLInputElement>(el, '#profile-city')?.value).toBe('Тернопіль');
    expect(q<HTMLTextAreaElement>(el, '#profile-urgentMessage')?.value).toBe(SAVED.urgentMessage);
    expect(byTestId(el, 'emergency-status')?.textContent).toContain('Готово');
    expect(byTestId(el, 'open-map')).not.toBeNull();
    expect(el.textContent).toContain('Швидка допомога в Україні');
    expect(byTestId(el, 'discard')).toBeNull();
    expect(state.lastSavedUtc()).toBe(SAVED.updatedOnUtc);
    await expectNoAxeViolations(el);
  });

  it('shows a never-saved profile empty, with 103 and "Required for go-live"', async () => {
    const el = (await render(NEVER_SAVED)).nativeElement as HTMLElement;

    expect(q<HTMLInputElement>(el, '#profile-clinicName')?.value).toBe('Dev Clinic Lviv');
    expect(q<HTMLInputElement>(el, '#profile-city')?.value).toBe('');
    expect(q<HTMLInputElement>(el, '#profile-emergencyNumber')?.value).toBe('103');
    expect(byTestId(el, 'emergency-status')?.textContent).toContain('Потрібно для запуску');
    expect(state.lastSavedUtc()).toBeNull();
  });

  it('shows skeletons first and a retry after a failed load', async () => {
    api.get.mockReturnValue(new Promise(() => undefined));
    const loading = TestBed.createComponent(ProfileTabComponent);
    loading.detectChanges();
    expect(byTestId(loading.nativeElement, 'profile-loading')).not.toBeNull();

    const fixture = await render(null);
    const el = fixture.nativeElement as HTMLElement;
    expect(byTestId(el, 'profile-load-failed')).not.toBeNull();
    await expectNoAxeViolations(el);

    api.get.mockResolvedValue({ kind: 'ok', value: SAVED });
    q<HTMLButtonElement>(el, '[data-testid="profile-load-failed"] button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q<HTMLInputElement>(el, '#profile-city')?.value).toBe('Тернопіль');
  });

  it('shows the save bar while edited, updates the preview, and discards', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;

    type(fixture, q<HTMLInputElement>(el, '#profile-address')!, 'вул. Нова, 1');

    expect(byTestId(el, 'discard')).not.toBeNull();
    expect(byTestId(el, 'preview-answer')?.textContent).toContain('вул. Нова, 1');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);

    byTestId(el, 'discard')!.dispatchEvent(new Event('click'));
    fixture.detectChanges();

    expect(q<HTMLInputElement>(el, '#profile-address')?.value).toBe(SAVED.address);
    expect(byTestId(el, 'discard')).toBeNull();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('saves, confirms, refreshes the version and reloads the session after a rename', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    const add = vi.spyOn(messages, 'add');
    const renamed = {
      ...SAVED,
      clinicName: 'Нова назва',
      version: 'v2',
      updatedOnUtc: '2026-12-26T11:00:00Z',
    };
    api.save.mockResolvedValue({ kind: 'ok', value: renamed });

    type(fixture, q<HTMLInputElement>(el, '#profile-clinicName')!, 'Нова назва');
    byTestId(el, 'save')!.dispatchEvent(new Event('click'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(api.save).toHaveBeenCalledWith(
      expect.objectContaining({ clinicName: 'Нова назва' }),
      'v1',
    );
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Зміни збережено' }),
    );
    expect(session.reload).toHaveBeenCalled();
    expect(state.lastSavedUtc()).toBe('2026-12-26T11:00:00Z');
    expect(byTestId(el, 'discard')).toBeNull();
  });

  it('marks invalid fields before calling the API and focuses the first one', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;

    type(fixture, q<HTMLInputElement>(el, '#profile-receptionPhone')!, 'abc');
    byTestId(el, 'save')!.dispatchEvent(new Event('click'));
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));

    expect(api.save).not.toHaveBeenCalled();
    expect(q(el, '#profile-receptionPhone-error')?.textContent).toContain('міжнародному форматі');
    expect(q(el, '#profile-receptionPhone')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement?.id).toBe('profile-receptionPhone');
    await expectNoAxeViolations(el);
  });

  it('shows the field errors returned by the API', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    api.save.mockResolvedValue({
      kind: 'validation',
      errors: [{ field: 'city', code: 'Field.TooLong' }],
    });

    type(fixture, q<HTMLInputElement>(el, '#profile-city')!, 'Тернопіль!');
    byTestId(el, 'save')!.dispatchEvent(new Event('click'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(q(el, '#profile-city-error')?.textContent).toContain('Занадто довгий текст');
  });

  it('works in English', async () => {
    const fixture = await render();
    const transloco = TestBed.inject((await import('@jsverse/transloco')).TranslocoService);
    transloco.setActiveLang('en');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Emergency help');
    await expectNoAxeViolations(el);
  });

  describe('when saving goes wrong', () => {
    async function editAndSave(result: SaveResult<ClinicProfile>) {
      const fixture = await render();
      const el = fixture.nativeElement as HTMLElement;
      api.save.mockResolvedValue(result);
      type(fixture, q<HTMLInputElement>(el, '#profile-city')!, 'Львів');
      byTestId(el, 'save')!.dispatchEvent(new Event('click'));
      await fixture.whenStable();
      fixture.detectChanges();
      return { fixture, el };
    }

    it('shows the conflict and loads the latest version on request', async () => {
      const { fixture, el } = await editAndSave({ kind: 'conflict' });

      expect(byTestId(el, 'conflict')?.textContent).toContain('Хтось інший змінив ці дані');
      await expectNoAxeViolations(el);

      api.get.mockResolvedValue({ kind: 'ok', value: { ...SAVED, city: 'Київ', version: 'v3' } });
      byTestId(el, 'load-latest')!.dispatchEvent(new Event('click'));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(q<HTMLInputElement>(el, '#profile-city')?.value).toBe('Київ');
      expect(byTestId(el, 'conflict')).toBeNull();
      expect(byTestId(el, 'save')).toBeNull();
    });

    it('keeps the edits after a network error and retries', async () => {
      const { fixture, el } = await editAndSave({ kind: 'failed' });

      expect(byTestId(el, 'save-error')?.textContent).toContain('Не вдалося зберегти');
      expect(q<HTMLInputElement>(el, '#profile-city')?.value).toBe('Львів');
      expect(byTestId(el, 'save')?.textContent).toContain('Повторити');

      api.save.mockResolvedValue({ kind: 'ok', value: { ...SAVED, city: 'Львів', version: 'v2' } });
      byTestId(el, 'save')!.dispatchEvent(new Event('click'));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(api.save).toHaveBeenCalledTimes(2);
      expect(byTestId(el, 'save')).toBeNull();
    });

    it('makes the fields read-only while saving', async () => {
      const fixture = await render();
      const el = fixture.nativeElement as HTMLElement;
      api.save.mockReturnValue(new Promise(() => undefined));
      type(fixture, q<HTMLInputElement>(el, '#profile-city')!, 'Львів');

      byTestId(el, 'save')!.dispatchEvent(new Event('click'));
      fixture.detectChanges();

      expect(q<HTMLInputElement>(el, '#profile-city')?.readOnly).toBe(true);
    });

    it('asks the browser to confirm unloading only while there are unsaved edits', async () => {
      const fixture = await render();
      const el = fixture.nativeElement as HTMLElement;
      const clean = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(clean);
      expect(clean.defaultPrevented).toBe(false);

      type(fixture, q<HTMLInputElement>(el, '#profile-city')!, 'Львів');
      const dirty = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(dirty);
      expect(dirty.defaultPrevented).toBe(true);
    });
  });
});
