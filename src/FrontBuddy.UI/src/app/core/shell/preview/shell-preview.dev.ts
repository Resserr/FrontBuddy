import { ShellStateService } from '@core/shell/shell-state.service';
import { BotMode, ConnectionState, MembershipRole, ShellUser } from '@core/shell/shell-state.model';

/*
 * DEV ONLY. Sample data from docs/design/source/Sidebar.dc.html and Topbar.dc.html, for
 * comparing the shell with the artboards: http://localhost:4200/?preview=design
 * Overrides: role=owner|receptionist|viewer|platform, mode=test|live,
 * conn=connected|reconnecting|disconnected. All names are fictional sample data.
 * theme=dark adds `.fb-dark` on any page, sign-in and picker included, for design review.
 */

type PreviewRole = MembershipRole | 'platform';

const ROLES: readonly PreviewRole[] = [
  'owner',
  'administrator',
  'receptionist',
  'viewer',
  'platform',
];
const MODES: readonly BotMode[] = ['test', 'live'];
const CONNECTIONS: readonly ConnectionState[] = ['connected', 'reconnecting', 'disconnected'];

const SAMPLE_CLINIC = { name: 'Стоматологія Посмішка', city: 'Тернопіль', initials: 'СП' };

const SAMPLE_USERS: Record<PreviewRole, Omit<ShellUser, 'isPlatformAdmin'>> = {
  owner: { name: 'Наталія Гнатюк', initials: 'НГ' },
  administrator: { name: 'Наталія Гнатюк', initials: 'НГ' },
  receptionist: { name: 'Ірина Мельник', initials: 'ІМ' },
  viewer: { name: 'Віктор Лисенко', initials: 'ВЛ' },
  platform: { name: 'Дмитро Савчук', initials: 'ДС' },
};

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function applyShellPreview(
  state: ShellStateService,
  params: URLSearchParams,
  document?: Document,
): void {
  if (params.get('theme') === 'dark') {
    document?.documentElement.classList.add('fb-dark');
  }
  if (params.get('preview') !== 'design') {
    return;
  }

  state.previewActive.set(true);
  const role = pick(params.get('role'), ROLES, 'receptionist');
  const user = SAMPLE_USERS[role];

  state.clinic.set(SAMPLE_CLINIC);
  state.user.set({
    ...user,
    isPlatformAdmin: role === 'platform',
  });
  state.role.set(role === 'platform' ? null : role);

  state.botMode.set(pick(params.get('mode'), MODES, 'test'));
  state.testAccountCount.set(3);
  state.goLiveReady.set(true);

  state.connection.set(pick(params.get('conn'), CONNECTIONS, 'connected'));

  state.inboxCount.set(7);
  state.conversationCount.set(3);
  state.hasUrgent.set(true);
  state.notificationCount.set(4);
}
