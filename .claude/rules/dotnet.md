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