# FrontBuddy

Multi-tenant AI receptionist for dental clinics. Patients chat with a per-clinic Telegram bot that answers from the clinic's own data and collects booking requests staff confirm in a web app.
Product details: @docs/product.md
UI designs: `docs/design/` (screen map in `README.md`, tokens in `tokens.md`). Use the tokens and PrimeNG components; don't invent styles.

## Stack
- .NET 10 (SDK pinned in `global.json`), ASP.NET Core minimal APIs, MediatR, EF Core + SQL Server (Azure SQL `VECTOR` for RAG)
- AI: Microsoft Agent Framework over Azure OpenAI (EU deployment). `src/FrontBuddy.Ai` (Python/LangChain) is a throwaway prototype: don't extend it or call it from .NET
- Web app: Angular 22 at `src/FrontBuddy.UI` (PrimeNG + Tailwind + Transloco, live updates via SignalR). Frontend rules and commands: `src/FrontBuddy.UI/CLAUDE.md`
  - Local sign-in: run the API, `npm start` in `src/FrontBuddy.UI`, then paste the `dotnet user-jwts` token below into the "Development only" panel on the sign-in page
- Azure, Poland Central, via Terraform in `deployment/terraform`. Keep it cheap: single `prod` env, no new Azure services without a measured need

## Backend commands (run from repo root)
- Run API: `dotnet run --project src/FrontBuddy.Api` → http://localhost:5028, health check `GET /api/v1/status`
  - Currently always errors: debug `Task.Delay` in `Endpoints/StatusEndpoint.cs`. Don't treat that as "API is down"
- Local DB: `docker run -d --name frontbuddy-sql -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='<pwd>' -p 1433:1433 mcr.microsoft.com/mssql/server:2025-latest`
- DB connection: `dotnet user-secrets set "Database:ConnectionString" "<conn>" --project src/FrontBuddy.Api` or env var `Database__ConnectionString` (appsettings value is empty on purpose)
- Development startup applies migrations and seeds a fixed dev user + two clinics (`Database:InitializeOnStartup`). Auth is JwtBearer: in Development get a token with `dotnet user-jwts create --project src/FrontBuddy.Api --name dev-admin --claim email=admin@frontbuddy.dev --claim "name=Dev Admin" --output token` and send it as `Authorization: Bearer`; paste tokens into `src/FrontBuddy.Api/FrontBuddy.Api.http`. No or invalid token = 401. Entra External ID later changes only `Authentication:Schemes:Bearer` config (Authority, ValidAudiences)
- Build / typecheck: `dotnet build FrontBuddy.sln` (`TreatWarningsAsErrors` is on, so warnings fail the build)
- Lint: `dotnet format FrontBuddy.sln --verify-no-changes` (fix with `dotnet format FrontBuddy.sln`)
- Test: `dotnet test --solution FrontBuddy.sln` (native Microsoft.Testing.Platform mode via `global.json`; xUnit v3). Projects live under `tests/FrontBuddy.<Layer>.Tests` and must be in the .sln. One project: `dotnet test --project tests/FrontBuddy.Api.Tests`
- Migrations: `dotnet ef migrations add <Name> --project src/FrontBuddy.Infrastructure --startup-project src/FrontBuddy.Api`
  - Never edit an applied migration; add a new one
- Terraform: `az login`, then `terraform -chdir=deployment/terraform init` / `plan`. State is local for now; never commit `terraform.tfstate`

## Where things live
- `src/FrontBuddy.Domain`: entities (`Entity`, private ctor + static `Create`), value objects, `Result`/`Error`, repository interfaces, `<Aggregate>Errors`
- `src/FrontBuddy.Application`: one folder per use case (`Tenants/GetTenant/{Query,Handler,Response}`). Handlers are `internal sealed` and implement `ICommandHandler`/`IQueryHandler`, returning `Result<T>`
  - `Conversations/` (planned): channel-agnostic `ConversationEngine` + bot tools
- `src/FrontBuddy.Infrastructure`: EF `FrontBuddyDbContext`, `Persistence/Configurations` (one `IEntityTypeConfiguration` per entity), repositories. External adapters (Telegram, Azure OpenAI, Blob, Key Vault) go here (none exist yet)
- `src/FrontBuddy.Api`: endpoints as `Map<Name>Endpoint` extension methods under `Endpoints/`, wired in `Program.cs`. No business logic here
- Dependencies point inward: Api → Application/Infrastructure → Domain. Domain references nothing
- - `src/FrontBuddy.UI`: Angular staff web app. Talks to the API only; no business rules duplicated in the UI

## Multi-tenancy (tenant = clinic)
- The clinic key is `TenantId` (Guid). Every clinic-owned entity has a `TenantId`, and every query, vector search, blob path and background job is scoped to it
- Resolve the tenant from the authenticated user's selected `TenantMembership`, or for Telegram from the bot the webhook arrived on (`/telegram/{botId}`). The web app selects the clinic with the `X-Clinic-Id` header, verified against the user's active memberships in one shared place (never in handlers). Never trust a tenant ID from a request body or query string
- Roles (`MembershipRole`: Owner, Administrator, Receptionist, Viewer) and memberships live in our DB. Entra External ID provides identity only. Platform access is User.PlatformRole (None, Admin), separate from clinic MembershipRole. Never add platform roles to MembershipRole
- Per-clinic settings (language, allowed languages, retention, emergency text) are data on the tenant, never constants

## Bot brain vs channels
- `ConversationEngine` takes `(tenantId, conversationId, message, channel)` and returns replies and actions. It must not reference Telegram types
- Channel adapters (Telegram now; WhatsApp/Viber/voice later) live in Infrastructure and only translate to and from the engine
- Bot tools (`find_services`, `list_dentists`, `search_knowledge`, `create_booking_request`, …) are MediatR handlers, so voice reuses them as-is
- Single agent only. No multi-agent workflows
- Prices, hours and dentists come from DB tables via tools, never from RAG chunks or model memory. RAG covers only FAQ, policies and uploaded documents

## Bot safety rules (non-negotiable)
- Never give medical advice: no diagnosis, medication or "is this normal". Clinical, urgent or unanswerable questions → handoff
- Urgent cases (pain/emergency, bleeding, swelling, trauma, fever) get the fixed urgent template right away: clinic phone + emergency number (103 in Ukraine)
- During handoff the bot stays silent until staff click "Return to bot" or 24h pass. This check is code in the engine, not a prompt instruction
- The first contact discloses that it's an AI, then shows a Continue gate. No personal data is collected before Continue
- Disclosure, urgent, reminder, confirmation and handoff texts are per-language templates sent verbatim, never LLM-generated
- Minimal health data: no symptom fields. Patient data is Telegram user ID, first name, language, plus name/phone on booking requests only
  - Logs and traces carry IDs only: no message text, names or phones
  - Retention jobs and `/delete` must cover every new table holding patient data
- Language: reply in the patient's language if it's in the clinic's allowed list, otherwise in the clinic default. The pilot clinic (Ternopil) defaults to `uk`, but never hardcode Ukrainian

## Before finishing a task
For UI changes, follow the checklist in `src/FrontBuddy.UI/CLAUDE.md`. For backend changes:
1. `dotnet build FrontBuddy.sln` passes with zero warnings
2. `dotnet test --solution FrontBuddy.sln` passes. New handlers and domain logic get tests. Prompt, tool or model changes must pass the conversation eval suite with zero safety failures (suite not built yet: until then, say the change is unevaluated)
3. `dotnet format FrontBuddy.sln --verify-no-changes` is clean for files you touched
4. A schema change has a migration. A new clinic-owned table has `TenantId` plus retention/`/delete` coverage
5. If you didn't run something, or it failed, say so
