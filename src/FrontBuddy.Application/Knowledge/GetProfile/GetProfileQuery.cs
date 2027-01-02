using FrontBuddy.Application.Abstractions.Messaging;

namespace FrontBuddy.Application.Knowledge.GetProfile;

/// <summary>Reads the profile of the clinic selected for this request.</summary>
public sealed record GetProfileQuery : IQuery<ProfileResponse>;
