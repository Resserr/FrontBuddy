import { CurrentUser } from '@core/session/current-user.model';

export const TERNOPIL = { tenantId: 'c1', name: 'Dev Clinic Ternopil', role: 'owner' } as const;
export const LVIV = { tenantId: 'c2', name: 'Dev Clinic Lviv', role: 'receptionist' } as const;

export function userWith(
  memberships: CurrentUser['memberships'],
  overrides: Partial<CurrentUser> = {},
): CurrentUser {
  return {
    id: 'u1',
    email: 'admin@frontbuddy.dev',
    displayName: 'Dev Admin',
    isPlatformAdmin: false,
    memberships,
    ...overrides,
  };
}
