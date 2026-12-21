using FrontBuddy.Domain.Abstractions;
using MediatR;

namespace FrontBuddy.Application.Abstractions.Messaging;

public interface IQuery<TResponse> : IRequest<Result<TResponse>> {}
