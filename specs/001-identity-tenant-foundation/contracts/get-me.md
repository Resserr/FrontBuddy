# Contract: `GET /api/v1/me`

Returns the signed-in user and the clinics they can work in. Requires authentication. Not clinic-scoped: `X-Clinic-Id` is ignored.

## Request

```http
GET /api/v1/me
Accept: application/json
Authorization: Bearer <token>   # dotnet user-jwts create --name dev-admin --claim email=admin@frontbuddy.dev --claim "name=Dev Admin"
```

## 200 OK

```json
{
  "id": "d0000000-0000-0000-0000-000000000001",
  "email": "admin@frontbuddy.dev",
  "displayName": "Dev Admin",
  "platformRole": "Admin",
  "memberships": [
    {
      "tenantId": "c0000000-0000-0000-0000-000000000002",
      "tenantName": "Dev Clinic Lviv",
      "role": "Receptionist"
    },
    {
      "tenantId": "c0000000-0000-0000-0000-000000000001",
      "tenantName": "Dev Clinic Ternopil",
      "role": "Owner"
    }
  ]
}
```

| Field | Type | Notes |
|---|---|---|
| id | Guid | FrontBuddy user id (not the external subject) |
| email | string | Stored, normalised email |
| displayName | string | |
| platformRole | `"None"` \| `"Admin"` | From `User.PlatformRole` only |
| memberships | array | Only memberships where `MembershipAccess.IsAccessible` holds (Active membership in an Active or InProgress clinic). Sorted by `tenantName`. May be empty |
| memberships[].tenantId | Guid | Value to send as `X-Clinic-Id` |
| memberships[].tenantName | string | |
| memberships[].role | `"Owner"` \| `"Administrator"` \| `"Receptionist"` \| `"Viewer"` | |

Membership and clinic statuses are not exposed. Inaccessible memberships are simply absent.

## Errors

| Status | When |
|---|---|
| 401 | Not authenticated |
| 400 `User.InvalidEmail` / `User.InvalidDisplayName` / `User.InvalidExternalIdentity` | A token claim is not a valid email, or the name, issuer or subject is too long (nothing is written) |
| 403 `User.NotActive` | User Suspended or Deleted |
| 409 `User.EmailInUse` | First sign-in collides with another user's email |

See [http-headers.md](http-headers.md) for the body shapes.

## Application mapping

`MeEndpoint` → `ISender.Send(new GetCurrentUserQuery())` → `GetCurrentUserQueryHandler` (reads `ICurrentUser.UserId`, `IUserRepository`, `IUserMembershipReader`) → `Result<CurrentUserResponse>` → `ResultExtensions` → HTTP.
