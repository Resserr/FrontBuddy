---
paths:
  - "src/**/*.cs"
  - "tests/**/*.cs"
description: This file describes the .NET code style for the project.
---

# .NET conventions

## CQRS with MediatR
- Every use case is a command (changes state) or a query (reads only). Queries never modify data
- Commands implement `ICommand` / `ICommand<TResponse>`, queries implement `IQuery<TResponse>` (`Application/Abstractions/Messaging`). Never implement `IRequest` directly
- Handlers implement `ICommandHandler` / `IQueryHandler`, are `internal sealed`, use primary constructors, and always return `Result` / `Result<T>`
- One folder per use case: `Application/<Aggregate>/<UseCase>/`
  - `<UseCase>Command.cs` or `<UseCase>Query.cs` — `sealed record`
  - `<UseCase>CommandHandler.cs` / `<UseCase>QueryHandler.cs`
  - `<Name>Response.cs` — `sealed record` (never return domain entities)
- Endpoints only map HTTP to a command/query, call `ISender.Send`, and map the `Result` to an HTTP response. No logic in endpoints
- Handlers never call other handlers via MediatR. Share logic through domain methods or services

## Result pattern
- Expected failures (not found, validation, business rule) return a failed `Result`. Never throw exceptions for them
- Exceptions only for truly unexpected states (bugs, infrastructure failure)
- Use implicit conversions, not factory calls:
  - success: `return response;` (not `Result.Success(response)`)
  - failure: `return TenantErrors.NotFound;` (not `Result.Failure<T>(...)`)
  - `Result.Success()` is only for non-generic `Result`
- Never return `null` to mean "not found". Return a specific error
- Check `result.IsFailure` before reading `.Value`
- Errors are defined once, as `static readonly` fields in `<Aggregate>Errors` in the Domain project, with code format `"<Aggregate>.<Reason>"` (e.g. `"Tenant.NotFound"`)
- Each `Error` has an `ErrorType` (NotFound, Validation, Conflict, Forbidden, Failure). The API maps it to an HTTP status in one shared place

## Domain
- Entities: private constructor + static `Create` returning `Result<T>` when creation can fail
- State changes go through entity methods that enforce invariants. No public setters
- Value objects (e.g. `Name`, `EmailAddress`) validate in their factory and are immutable

## Style
- File-scoped namespaces, primary constructors, `sealed` by default
- Use primary-constructor parameters directly; don't copy them into private fields
- Every async method takes and passes on a `CancellationToken`

## Domain-Driven Design (rich model, not anemic)
- Behaviour and invariants live in entities and aggregates. Handlers only orchestrate: load the aggregate, call a domain method, save. No business rules in handlers, endpoints or EF configurations
- Domain methods use the ubiquitous language (`Suspend`, `AddMember`, `ChangeRole`, `Confirm`), never generic setters like `SetStatus`. They return `Result` when a rule can be violated
- Aggregates:
  - Each aggregate has one root. Child entities are created and changed only through root methods (e.g. memberships only via `Tenant.AddMember`)
  - Other aggregates are referenced by ID only, never by navigation to their root
  - Repositories exist only for aggregate roots
- Entities: `sealed`, private constructor, static `Create` (returning `Result<T>` when creation can fail), properties `{ get; private set; }`. Collections are exposed as `IReadOnlyCollection<T>` backed by a private `List<T>`
- The domain never reads the clock or generates time itself: pass `DateTime utcNow` in (from `TimeProvider` in Application)
- Domain services only for logic that spans aggregates and belongs to neither. Prefer a method on the entity first

## Value objects
- Value objects are `sealed record` types (value equality for free)
- Value objects with rules (most of them): private constructor + static `Create(...)` returning `Result<T>`. Validate and normalise there (trim, lower-case email). Properties are get-only (`{ get; }`, not `init`), so `with` expressions can't bypass validation
- Positional records (`record Name(string Value)`) only for value objects with no rules at all
- No EF attributes in Domain. Map value objects in Infrastructure configurations (complex/owned properties or value converters)

## Access modifiers (most restrictive that works)
- Default order: `private` → `protected` (only real extension points for subclasses, e.g. the `Entity` constructor) → `internal` → `public` (only what another project must use)
- Domain: aggregate roots, value objects, errors and repository interfaces are `public`. Child-entity factories and mutators the root uses are `internal`
- Application: handlers and validators are `internal sealed`. Commands, queries and responses are `public sealed record`
- Infrastructure: repositories, configurations, adapters and the DbContext are `internal sealed`. Only the `DependencyInjection` extension is `public`
- Never widen access for EF Core or tests: EF works with private constructors and setters. Test through the public API; use `InternalsVisibleTo` only when there's no other way

## Clean Architecture (code rules; layout and dependency direction are in the root CLAUDE.md)
- Domain has no NuGet dependencies except primitives (no EF Core, no MediatR, no logging)
- Application defines the interfaces it needs (`ICurrentUser`, `ITenantContext`, repositories via Domain, `IUnitOfWork`, external services such as `ITelegramClient`). Infrastructure implements them. Application never references Infrastructure types, `DbContext` or EF Core namespaces
- Handlers never return domain entities or EF types. Map to `Response` records inside Application
- Api contains only: endpoint mapping, request → command/query mapping, `Result` → HTTP mapping, auth/middleware wiring. No repositories or `DbContext` in Api
- Cross-cutting concerns (validation, logging, transactions) go in MediatR pipeline behaviours, not in each handler
- Every layer registers its own services in its `DependencyInjection.cs`. `Program.cs` only calls `AddApplicationLayer()` / `AddInfrastructure()` and maps endpoints
- Tenant scoping is applied in Infrastructure (repository filters / EF global query filter on `TenantId` from `ITenantContext`), so a handler can't forget it