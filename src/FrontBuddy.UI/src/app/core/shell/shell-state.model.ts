/** Mirrors the backend `MembershipRole`. */
export type MembershipRole = 'owner' | 'administrator' | 'receptionist' | 'viewer';

export type BotMode = 'test' | 'live';

export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export interface ShellClinic {
  name: string;
  /** Not returned by the API yet; the sidebar shows only the role without it. */
  city?: string;
  initials: string;
}

export interface ShellUser {
  name: string;
  initials: string;
  /** Platform admin is a user flag, not a clinic role. */
  isPlatformAdmin: boolean;
}
