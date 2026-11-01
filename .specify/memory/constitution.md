<!--
Sync Impact Report
- Version change: 1.0.1 → 1.0.2 (PATCH: clarification)
- Modified principles: I. Tenant Isolation (own-membership lookup and dev seeding exceptions
  to the cross-tenant rule)
- Added principles: none
- Added sections: none
- Removed sections: none
- Templates: plan/spec/tasks templates read this file at runtime; no template edits made
- Runtime guidance: no CLAUDE.md change needed
- Deferred TODOs: none
- Remove this comment before committing.
-->

# FrontBuddy Constitution

## Core Principles

### I. Tenant Isolation (NON-NEGOTIABLE)

- Every clinic-owned record MUST carry a `TenantId`.
- Every query, vector search, stored file and background job MUST be scoped to exactly one
  tenant.
- The tenant MUST be resolved server-side: from the authenticated user's selected membership,
  or from the channel identity a message arrived on. The client MAY indicate which of the
  caller's memberships to use via a single dedicated request header. The server MUST verify it
  against the caller's active memberships on every request and take the tenant and role only
  from the stored membership. A tenant ID MUST NOT be read from the request body or query
  string, and an unverified client value MUST NEVER be used as the tenant.
- Cross-tenant reads or writes MUST NOT exist outside explicit, audited platform-admin
  operations. Two narrow exceptions apply: (a) reading the authenticated user's own
  memberships, with each clinic's id, name and status, to list or verify which clinic they
  may act in. No other clinic-owned data may be read this way. (b) Seeding fixed
  development data, which MUST run only in the Development environment.

Rationale: one leaked patient conversation between clinics ends the business and breaks the law.

### II. Patient Safety (NON-NEGOTIABLE)

- The bot MUST NOT give medical advice: no diagnosis, no medication guidance, no "is this
  normal" judgements.
- Clinical, urgent or unclear messages MUST result in a human handoff.
- Urgent cases MUST immediately receive the clinic's contact and emergency information.
- The bot MUST disclose that it is an AI on first contact.
- Safety-critical texts (AI disclosure, urgent, handoff, reminder, confirmation) MUST be fixed
  per-language templates sent verbatim, never LLM-generated.
- Guardrails (consent gate, bot silence during handoff, urgent path) MUST be enforced in code.
  Prompt instructions alone are insufficient.

Rationale: an LLM cannot be trusted to follow a prompt every time; patient harm is the one
failure we cannot recover from.

### III. Data Minimisation

- Features MUST NOT introduce fields that capture symptoms or other health details.
- Logs, traces and metrics MUST contain identifiers only: no message text, names or phone
  numbers.
- Every store holding patient data MUST be covered by retention cleanup and by patient-initiated
  deletion before the feature ships.
- No personal data MAY be collected before the patient has passed the consent gate.

Rationale: data we never store cannot leak, and clinics stay compliant with the least effort.

### IV. Grounded Answers

- Prices, opening hours, services and dentists MUST come only from structured clinic data
  retrieved through tools. They MUST NOT come from retrieved document text or model memory.
- Retrieval-augmented generation MUST be used only for free-form knowledge (FAQ, policies,
  uploaded documents).
- When no relevant data is found, the bot MUST hand off rather than guess.
- Each bot reply SHOULD record which records or chunks it was grounded on.

Rationale: a wrong price or a made-up opening time destroys patient trust in the clinic.

### V. Channel-Agnostic Brain

- The conversation engine and its tools MUST NOT depend on any channel's types or APIs.
- Each channel (Telegram now; WhatsApp, Viber and voice later) MUST be an adapter that only
  translates messages to and from the engine.
- Booking, knowledge and handoff logic MUST live once in the engine and tools, shared by all
  channels.

Rationale: the voice channel and future messengers must reuse the brain, not fork it.

### VI. Clean Architecture + CQRS

- Dependencies MUST point inward: Api → Application/Infrastructure → Domain. The Domain layer
  MUST NOT depend on any other layer.
- Every use case MUST be a command or query with a single handler that returns a `Result`
  rather than throwing for expected failures.
- The API layer MUST contain no business logic, only mapping, authentication and dispatch.
- External systems (LLM, messaging channels, storage, secrets) MUST be reached through
  Infrastructure behind Application-level abstractions.
- The domain model is rich (DDD): invariants and behaviour live in aggregates and entities, value objects are sealed records validated in their factories, and members use the most restrictive access modifier that works.

Rationale: a solo builder needs predictable structure so every feature, and every AI-assisted
change, lands in the same shape.

### VII. Simplicity and Cost

- The bot MUST run as a single agent. Multi-agent orchestration MUST NOT be introduced.
- New infrastructure, Azure services or third-party dependencies MUST NOT be added without a
  measured need documented in the feature plan.
- Scope SHOULD favour the smallest version that serves the pilot clinic. Anything larger is
  deferred to the roadmap.

Rationale: one person operates this on a pilot budget. Every moving part is a cost and a
failure mode.

### VIII. Language per Clinic

- Languages MUST be per-clinic configuration (a default plus an allowed set), never hardcoded.
- The bot MUST reply in the patient's language when it is allowed, otherwise in the clinic
  default.
- User-facing fixed texts MUST exist per supported language.
- Ukrainian is the pilot clinic's default, not a platform assumption.

Rationale: FrontBuddy is sold to clinics beyond the first, in other languages and countries.

## Technology Constraints

- Backend: .NET 10, ASP.NET Core, a CQRS mediator, EF Core on SQL Server / Azure SQL (native
  vectors for retrieval).
- AI: Microsoft Agent Framework over Azure OpenAI in an EU deployment.
- Web app: Angular SPA with real-time updates over SignalR.
- Channel (v1): one Telegram bot per clinic.
- Identity: Microsoft Entra External ID for identity only. Roles and memberships are owned by
  FrontBuddy.
- Hosting: Azure (Poland Central), provisioned with Terraform, sized for the lowest viable cost.

Changing any item in this list is an amendment (see Governance).

## Quality Gates

A change is complete only when all of the following hold:

- The solution builds with zero warnings.
- All tests pass. New handlers and domain logic MUST have tests. Test-first is allowed but not
  mandated.
- Formatting checks are clean for touched files.
- Every schema change ships with a migration. Applied migrations are never edited.
- Any change to prompts, tools or models passes the conversation evaluation suite with zero
  safety failures. Until that suite exists, such changes MUST be declared unevaluated.
- Every new clinic-owned store satisfies Principles I and III (tenant scoping, retention and
  deletion coverage).
- Plans MUST complete a Constitution Check. Any violation MUST be justified in the plan's
  complexity tracking or the plan is rejected.

## Governance

- This constitution overrides all other project guidance. `CLAUDE.md` is the runtime
  development guidance file (commands, paths, current state). If the two conflict, the
  constitution wins and `CLAUDE.md` is corrected.
- Amendments are made through a constitution update, recorded with a Sync Impact Report, and
  committed together with any required `CLAUDE.md` changes.
- Versioning follows semantic versioning:
  - MAJOR: a principle is removed or redefined
  - MINOR: a principle or section is added or materially expanded
  - PATCH: clarifications and wording
- Compliance is reviewed at every plan (Constitution Check) and every cross-artifact analysis.
  Violations of a MUST are critical and block implementation.

**Version**: 1.0.2 | **Ratified**: 2026-10-24 | **Last Amended**: 2026-10-25
