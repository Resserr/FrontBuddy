using FrontBuddy.Application.Abstractions.Messaging;

namespace FrontBuddy.Application.Knowledge.DeleteScheduleException;

/// <summary>Deletes a date exception of the selected clinic; <see cref="Version"/> is the loaded version.</summary>
public sealed record DeleteScheduleExceptionCommand(Guid Id, string? Version) : ICommand;
