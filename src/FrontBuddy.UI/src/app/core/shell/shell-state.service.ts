import { computed, Service, signal } from '@angular/core';
import {
  BotMode,
  ConnectionState,
  MembershipRole,
  ShellClinic,
  ShellUser,
} from './shell-state.model';

/**
 * What the sidebar and top bar show. Neutral until the API (membership, bot settings)
 * and SignalR (counts, connection) write to these signals.
 */
@Service()
export class ShellStateService {
  readonly clinic = signal<ShellClinic | null>(null);
  readonly user = signal<ShellUser | null>(null);
  readonly role = signal<MembershipRole | null>(null);

  /** Null until the bot settings feature provides it: the shell then hides test/live UI. */
  readonly botMode = signal<BotMode | null>(null);
  /** Whitelisted staff accounts in test mode; null until known. */
  readonly testAccountCount = signal<number | null>(null);
  readonly goLiveReady = signal(false);

  /** Null until live updates exist: the top bar then hides the connection label. */
  readonly connection = signal<ConnectionState | null>(null);

  readonly inboxCount = signal(0);
  readonly conversationCount = signal(0);
  readonly hasUrgent = signal(false);
  readonly notificationCount = signal(0);

  /** True when the dev design preview (`?preview=design`) owns these signals. */
  readonly previewActive = signal(false);

  /** Translation key under `roles.*` for the signed-in user, or null. */
  readonly roleKey = computed(() => {
    if (this.user()?.isPlatformAdmin) {
      return 'roles.platform';
    }
    const role = this.role();
    return role ? `roles.${role}` : null;
  });

  /** Back to neutral for data that belongs to one clinic (switch, sign-out). */
  resetClinicScoped(): void {
    this.botMode.set(null);
    this.testAccountCount.set(null);
    this.goLiveReady.set(false);
    this.connection.set(null);
    this.inboxCount.set(0);
    this.conversationCount.set(0);
    this.hasUrgent.set(false);
    this.notificationCount.set(0);
  }
}
