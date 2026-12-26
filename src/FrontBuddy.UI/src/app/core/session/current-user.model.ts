import { MembershipRole } from '@core/shell/shell-state.model';

/** Raw `GET /api/v1/me` body (specs/001-identity-tenant-foundation/contracts/get-me.md). */
export interface MeResponse {
  id: string;
  email: string;
  displayName: string;
  platformRole: 'None' | 'Admin';
  memberships: { tenantId: string; tenantName: string; role: string }[];
}

export interface ClinicMembership {
  /** Value sent as `X-Clinic-Id`. */
  readonly tenantId: string;
  readonly name: string;
  readonly role: MembershipRole;
}

/** The signed-in user. Memory only: never written to browser storage. */
export interface CurrentUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly isPlatformAdmin: boolean;
  /** In API order (sorted by clinic name server-side). */
  readonly memberships: readonly ClinicMembership[];
}

const ROLES: Record<string, MembershipRole> = {
  Owner: 'owner',
  Administrator: 'administrator',
  Receptionist: 'receptionist',
  Viewer: 'viewer',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/**
 * Validates and maps the `/me` body. Returns null for an unexpected shape. Memberships with
 * a role this app doesn't know are dropped (fails closed).
 */
export function mapMeResponse(raw: unknown): CurrentUser | null {
  if (!isRecord(raw) || !isString(raw['id']) || !isString(raw['email'])) {
    return null;
  }
  if (typeof raw['displayName'] !== 'string' || !Array.isArray(raw['memberships'])) {
    return null;
  }
  const memberships: ClinicMembership[] = [];
  for (const m of raw['memberships'] as unknown[]) {
    if (!isRecord(m) || !isString(m['tenantId']) || typeof m['tenantName'] !== 'string') {
      return null;
    }
    const role = typeof m['role'] === 'string' ? ROLES[m['role']] : undefined;
    if (role) {
      memberships.push({ tenantId: m['tenantId'], name: m['tenantName'], role });
    }
  }
  return {
    id: raw['id'],
    email: raw['email'],
    displayName: raw['displayName'],
    isPlatformAdmin: raw['platformRole'] === 'Admin',
    memberships,
  };
}
