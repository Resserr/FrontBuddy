import { computed, effect, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { MessageService } from 'primeng/api';
import { AuthProvider } from '@core/auth/auth-provider';
import { safeReturnUrl } from '@core/auth/return-url';
import { ShellStateService } from '@core/shell/shell-state.service';
import { ClinicSelectionStore } from './clinic-selection.store';
import { ClinicMembership, CurrentUser } from './current-user.model';
import { initials } from './initials';
import { MeApi } from './me-api.service';

export type SessionStatus =
  'signed-out' | 'loading' | 'ready' | 'no-clinics' | 'inactive' | 'unlinked' | 'unavailable';

/** Statuses that have their own `/account/<status>` page. */
export const ACCOUNT_STATES = ['no-clinics', 'inactive', 'unlinked', 'unavailable'] as const;
export type AccountState = (typeof ACCOUNT_STATES)[number];

export function isAccountState(status: SessionStatus): status is AccountState {
  return (ACCOUNT_STATES as readonly string[]).includes(status);
}

/**
 * Owns "who am I" and the selected clinic (research R4). Applies the selection rules from
 * data-model.md and feeds the real user, clinic and role into the shell.
 */
@Service()
export class SessionService {
  private readonly auth = inject(AuthProvider);
  private readonly meApi = inject(MeApi);
  private readonly store = inject(ClinicSelectionStore);
  private readonly shell = inject(ShellStateService);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly messages = inject(MessageService, { optional: true });

  private readonly currentStatus = signal<SessionStatus>('signed-out');
  private readonly currentUser = signal<CurrentUser | null>(null);
  private readonly selectedId = signal<string | null>(null);

  private readonly endedByApi = signal(false);

  readonly status = this.currentStatus.asReadonly();
  /** True after the API rejected the sign-in (401), until the next sign-in or sign-out. */
  readonly sessionEnded = this.endedByApi.asReadonly();
  readonly user = this.currentUser.asReadonly();
  readonly selectedClinicId = this.selectedId.asReadonly();
  readonly memberships = computed<readonly ClinicMembership[]>(
    () => this.currentUser()?.memberships ?? [],
  );
  readonly selectedClinic = computed(
    () => this.memberships().find((m) => m.tenantId === this.selectedId()) ?? null,
  );
  readonly role = computed(() => this.selectedClinic()?.role ?? null);
  readonly hasMultipleClinics = computed(() => this.memberships().length > 1);

  private inFlight: Promise<SessionStatus> | null = null;
  /** Token the current status was loaded for; a new sign-in loads again. */
  private loadedToken: string | null = null;

  constructor() {
    effect(() => {
      const user = this.currentUser();
      const clinic = this.selectedClinic();
      if (this.shell.previewActive()) {
        return;
      }
      this.shell.user.set(
        user
          ? {
              name: user.displayName,
              initials: initials(user.displayName),
              isPlatformAdmin: user.isPlatformAdmin,
            }
          : null,
      );
      this.shell.clinic.set(clinic ? { name: clinic.name, initials: initials(clinic.name) } : null);
      this.shell.role.set(clinic?.role ?? null);
    });
  }

  /** Loads `/me` once per sign-in (deduplicated) and applies the selection rules. */
  load(): Promise<SessionStatus> {
    const token = this.auth.accessToken();
    if (!this.auth.session() || !token) {
      this.clear();
      return Promise.resolve('signed-out');
    }
    if (this.inFlight) {
      return this.inFlight;
    }
    const status = this.currentStatus();
    if (this.loadedToken === token && status !== 'unavailable' && status !== 'signed-out') {
      return Promise.resolve(status);
    }
    this.inFlight = this.fetch(token).finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  /** Loads `/me` again even if it was loaded for this sign-in ("Try again", clinic lost). */
  reload(): Promise<SessionStatus> {
    this.loadedToken = null;
    return this.load();
  }

  /** Selects one of the user's clinics for this tab (FR-011: never an id from elsewhere). */
  selectClinic(tenantId: string): void {
    const user = this.currentUser();
    if (!user || !user.memberships.some((m) => m.tenantId === tenantId)) {
      throw new Error('The clinic is not one of the signed-in user’s clinics.');
    }
    if (this.selectedId() !== tenantId) {
      this.shell.resetClinicScoped();
    }
    this.selectedId.set(tenantId);
    this.store.setTabClinic(tenantId);
    this.store.setLastUsed(user.id, tenantId);
  }

  /** The user's last used clinic on this browser, if still accessible. */
  lastUsedClinicId(): string | null {
    const user = this.currentUser();
    if (!user) {
      return null;
    }
    const id = this.store.lastUsedFor(user.id);
    return user.memberships.some((m) => m.tenantId === id) ? id : null;
  }

  /** Where the user belongs for the current status. */
  homeFor(returnUrl?: string | null): string {
    const status = this.currentStatus();
    if (status === 'ready') {
      return this.selectedId()
        ? (safeReturnUrl(returnUrl) ?? '/')
        : this.withReturn('/clinics', returnUrl);
    }
    if (isAccountState(status)) {
      return this.withReturn(`/account/${status}`, returnUrl);
    }
    return this.withReturn('/sign-in', returnUrl);
  }

  /** User-initiated sign-out (FR-005). The last used clinic stays, guarded by user id. */
  async signOut(): Promise<void> {
    await this.auth.signOut();
    this.clear();
    this.endedByApi.set(false);
    await this.router.navigateByUrl('/sign-in', { replaceUrl: true });
  }

  /** The API rejected the sign-in (401): end it here and in the provider (FR-020). */
  expired(): void {
    this.auth.expire();
    this.clear();
    this.endedByApi.set(true);
  }

  /** The API said the selected clinic is no longer accessible (FR-023). */
  async clinicLost(): Promise<void> {
    const lost = this.selectedClinic();
    this.selectedId.set(null);
    this.store.clearTab();
    this.shell.resetClinicScoped();
    if (lost) {
      this.messages?.add({
        severity: 'warn',
        summary: this.transloco.translate('states.clinicLost.title'),
        detail: this.transloco.translate('states.clinicLost.text', { clinic: lost.name }),
        life: 8000,
      });
    }
    await this.reload();
    await this.router.navigateByUrl(this.homeFor());
  }

  private async fetch(token: string): Promise<SessionStatus> {
    this.currentStatus.set('loading');
    const result = await this.meApi.get();
    this.loadedToken = token;
    switch (result.kind) {
      case 'ok':
        this.endedByApi.set(false);
        this.currentUser.set(result.user);
        this.applySelection(result.user);
        this.currentStatus.set(result.user.memberships.length === 0 ? 'no-clinics' : 'ready');
        break;
      case 'unauthenticated':
        this.expired();
        break;
      default:
        this.currentUser.set(null);
        this.selectedId.set(null);
        this.currentStatus.set(result.kind);
    }
    return this.currentStatus();
  }

  /** Selection rules, in order (data-model.md). */
  private applySelection(user: CurrentUser): void {
    const ids = user.memberships.map((m) => m.tenantId);
    const tabId = this.selectedId() ?? this.store.tabClinicId();
    let selected: string | null = null;
    if (ids.length === 0) {
      selected = null;
    } else if (tabId && ids.includes(tabId)) {
      selected = tabId;
    } else if (ids.length === 1) {
      selected = ids[0];
    } else {
      const lastUsed = this.store.lastUsedFor(user.id);
      selected = lastUsed && ids.includes(lastUsed) ? lastUsed : null;
    }
    if (selected) {
      this.selectClinic(selected);
    } else {
      this.selectedId.set(null);
      this.store.clearTab();
    }
  }

  private clear(): void {
    this.currentUser.set(null);
    this.selectedId.set(null);
    this.loadedToken = null;
    this.store.clearTab();
    this.shell.resetClinicScoped();
    this.currentStatus.set('signed-out');
  }

  private withReturn(path: string, returnUrl?: string | null): string {
    const safe = safeReturnUrl(returnUrl);
    return safe ? `${path}?returnUrl=${encodeURIComponent(safe)}` : path;
  }
}
