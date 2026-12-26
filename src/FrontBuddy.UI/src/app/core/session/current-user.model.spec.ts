import { mapMeResponse } from './current-user.model';

const body = {
  id: 'd0000000-0000-0000-0000-000000000001',
  email: 'admin@frontbuddy.dev',
  displayName: 'Dev Admin',
  platformRole: 'Admin',
  memberships: [
    { tenantId: 'c2', tenantName: 'Dev Clinic Lviv', role: 'Receptionist' },
    { tenantId: 'c1', tenantName: 'Dev Clinic Ternopil', role: 'Owner' },
  ],
};

describe('mapMeResponse', () => {
  it('maps the API body, keeping order and lower-casing roles', () => {
    expect(mapMeResponse(body)).toEqual({
      id: body.id,
      email: body.email,
      displayName: 'Dev Admin',
      isPlatformAdmin: true,
      memberships: [
        { tenantId: 'c2', name: 'Dev Clinic Lviv', role: 'receptionist' },
        { tenantId: 'c1', name: 'Dev Clinic Ternopil', role: 'owner' },
      ],
    });
  });

  it('treats platformRole None as not a platform admin', () => {
    expect(mapMeResponse({ ...body, platformRole: 'None' })?.isPlatformAdmin).toBe(false);
  });

  it('drops memberships with unknown roles', () => {
    const user = mapMeResponse({
      ...body,
      memberships: [{ tenantId: 'c9', tenantName: 'X', role: 'SuperUser' }],
    });
    expect(user?.memberships).toEqual([]);
  });

  it.each([null, 'text', {}, { ...body, id: 5 }, { ...body, memberships: 'no' }])(
    'returns null for an unexpected body %#',
    (raw) => {
      expect(mapMeResponse(raw)).toBeNull();
    },
  );
});
