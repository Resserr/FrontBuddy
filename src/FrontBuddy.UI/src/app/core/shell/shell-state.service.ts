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

  readonly botMode = signal<BotMode>('test');
  /** Whitelisted staff accounts in test mode; null until known. */
  readonly testAccountCount = signal<number | null>(null);
  readonly goLiveReady = signal(false);

  readonly connection = signal<ConnectionState>('disconnected');

  readonly inboxCount = signal(0);
  readonly conversationCount = signal(0);
  readonly hasUrgent = signal(false);
  readonly notificationCount = signal(0);

  /** Translation key under `roles.*` for the signed-in user, or null. */
  readonly roleKey = computed(() => {
    if (this.user()?.isPlatformAdmin) {
      return 'roles.platform';
    }
    const role = this.role();
    return role ? `roles.${role}` : null;
  });
}
