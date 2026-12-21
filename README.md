# FrontBuddy

FrontBuddy is an AI-powered virtual receptionist for appointment-based small businesses. It is designed as an industry-agnostic, multi-tenant SaaS platform, starting with dental clinics.

## Backend

The initial backend is a .NET 10 ASP.NET Core API organized with Clean Architecture boundaries.

```bash
dotnet restore FrontBuddy.sln
dotnet run --project src/FrontBuddy.Api
```

Check the API using the URL printed by `dotnet run`:

```http
GET /api/v1/status
```

```json
{
  "service": "FrontBuddy.Api",
  "status": "ok"
}
```

awd
