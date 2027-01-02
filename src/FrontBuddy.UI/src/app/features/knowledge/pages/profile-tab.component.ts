import { Component, computed, DOCUMENT, ElementRef, inject, OnInit, signal } from '@angular/core';
import { form, FormField, readonly, validate } from '@angular/forms/signals';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  LucideExternalLink,
  LucideLock,
  LucideMapPin,
  LucideShield,
  LucideTriangleAlert,
} from '@lucide/angular';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { SessionService } from '@core/session/session.service';
import { NowService } from '@core/time/now.service';
import { HasUnsavedChanges } from '../guards/unsaved-changes.guard';
import { ProfilePreviewCardComponent } from '../components/profile-preview-card.component';
import { SaveBarComponent } from '../components/save-bar.component';
import {
  ClinicProfile,
  PROFILE_FIELDS,
  ProfileField,
  ProfileForm,
  toProfileForm,
} from '../models/profile.model';
import { KnowledgeStateService } from '../services/knowledge-state.service';
import { ProfileApiService } from '../services/profile-api.service';
import { checkProfile, isValidLink, PROFILE_LIMITS } from '../validation/profile';

const EMPTY_FORM: ProfileForm = {
  clinicName: '',
  city: '',
  address: '',
  mapLink: '',
  receptionPhone: '',
  secondPhone: '',
  emergencyNumber: '',
  urgentMessage: '',
  privacyNoticeLink: '',
};

/** Clinic profile tab, KnowledgeProfile.dc.html (FR-021). Saves explicitly via the save bar (FR-015a). */
@Component({
  selector: 'app-profile-tab',
  imports: [
    FormField,
    TranslocoPipe,
    ButtonDirective,
    IconField,
    InputIcon,
    InputText,
    Message,
    Skeleton,
    Tag,
    Textarea,
    LucideExternalLink,
    LucideLock,
    LucideMapPin,
    LucideShield,
    LucideTriangleAlert,
    ProfilePreviewCardComponent,
    SaveBarComponent,
  ],
  templateUrl: './profile-tab.component.html',
  styleUrl: './knowledge-tab.css',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class ProfileTabComponent implements OnInit, HasUnsavedChanges {
  private readonly api = inject(ProfileApiService);
  private readonly state = inject(KnowledgeStateService);
  private readonly now = inject(NowService);
  private readonly session = inject(SessionService);
  private readonly messages = inject(MessageService);
  private readonly transloco = inject(TranslocoService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly document = inject(DOCUMENT);

  protected readonly limits = PROFILE_LIMITS;
  protected readonly status = signal<'loading' | 'failed' | 'ready'>('loading');
  protected readonly saving = signal(false);
  protected readonly saveError = signal<'network' | null>(null);
  protected readonly conflict = signal(false);
  protected readonly attempted = signal(false);
  protected readonly serverErrors = signal<Partial<Record<ProfileField, string>>>({});

  private readonly loaded = signal<ClinicProfile | null>(null);
  private readonly saved = signal<ProfileForm>(EMPTY_FORM);
  protected readonly model = signal<ProfileForm>(EMPTY_FORM);

  protected readonly dirty = computed(() =>
    PROFILE_FIELDS.some((field) => this.model()[field] !== this.saved()[field]),
  );
  private readonly clientErrors = computed(() => checkProfile(this.model()));
  /** Errors shown on screen: after a save attempt, the client checks; always, the API's own. */
  protected readonly errors = computed<Partial<Record<ProfileField, string>>>(() => ({
    ...(this.attempted() ? this.clientErrors() : {}),
    ...this.serverErrors(),
  }));
  /** Signal Form over the model: read-only while saving; each field shows its current error code. */
  protected readonly f = form(this.model, (path) => {
    for (const field of PROFILE_FIELDS) {
      readonly(path[field], () => this.saving());
      validate(path[field], () => {
        const code = this.errors()[field];
        return code ? { kind: code } : undefined;
      });
    }
  });
  protected readonly emergencyReady = computed(() => {
    const loaded = this.loaded();
    return !!loaded?.version && !!loaded.emergencyNumber && !!loaded.urgentMessage;
  });
  protected readonly mapLinkValid = computed(() => isValidLink(this.model().mapLink));
  protected readonly urgentLength = computed(() => this.model().urgentMessage.length);

  ngOnInit(): void {
    void this.load();
  }

  hasUnsavedChanges(): boolean {
    return this.status() === 'ready' && this.dirty();
  }

  confirmLeave(): Promise<boolean> {
    return this.state.confirmLeave();
  }

  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  protected async load(): Promise<void> {
    this.status.set('loading');
    const result = await this.api.get();
    if (result.kind === 'failed') {
      this.status.set('failed');
      return;
    }
    this.apply(result.value);
    this.status.set('ready');
  }

  protected discard(): void {
    this.model.set({ ...this.saved() });
    this.resetFeedback();
  }

  protected async loadLatest(): Promise<void> {
    this.resetFeedback();
    await this.load();
  }

  protected async save(): Promise<void> {
    if (this.saving()) {
      return;
    }
    this.serverErrors.set({});
    this.attempted.set(true);
    if (Object.keys(this.clientErrors()).length > 0) {
      this.focusFirstInvalid();
      return;
    }

    this.saving.set(true);
    this.saveError.set(null);
    const previousName = this.saved().clinicName;
    const result = await this.api.save(this.model(), this.loaded()?.version ?? null);
    this.saving.set(false);

    switch (result.kind) {
      case 'ok':
        this.apply(result.value);
        this.resetFeedback();
        this.now.tick();
        this.messages.add({
          severity: 'success',
          summary: this.transloco.translate('knowledge.save.savedTitle'),
          life: 4000,
        });
        if (result.value.clinicName !== previousName) {
          void this.session.reload();
        }
        break;
      case 'validation':
        this.serverErrors.set(
          Object.fromEntries(result.errors.map((error) => [error.field, error.code])),
        );
        this.focusFirstInvalid();
        break;
      case 'conflict':
        this.conflict.set(true);
        break;
      default:
        this.saveError.set('network');
    }
  }

  protected errorKey(field: ProfileField): string | null {
    const code = this.errors()[field];
    return code ? `errors.validation.${code}` : null;
  }

  private apply(profile: ClinicProfile): void {
    const values = toProfileForm(profile);
    this.loaded.set(profile);
    this.saved.set(values);
    this.model.set({ ...values });
    this.state.lastSavedUtc.set(profile.updatedOnUtc);
  }

  private resetFeedback(): void {
    this.attempted.set(false);
    this.serverErrors.set({});
    this.saveError.set(null);
    this.conflict.set(false);
  }

  private focusFirstInvalid(): void {
    const field = PROFILE_FIELDS.find((name) => this.errors()[name]);
    if (!field) {
      return;
    }
    // Let the error state render first.
    this.document.defaultView?.setTimeout(() => {
      const input = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(
        `#profile-${field}`,
      );
      input?.focus();
    });
  }
}
