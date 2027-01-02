using FrontBuddy.Application.Abstractions.Messaging;

namespace FrontBuddy.Application.Knowledge.GetOpeningHours;

/// <summary>Reads the opening hours of the clinic selected for this request.</summary>
public sealed record GetOpeningHoursQuery : IQuery<OpeningHoursResponse>;
