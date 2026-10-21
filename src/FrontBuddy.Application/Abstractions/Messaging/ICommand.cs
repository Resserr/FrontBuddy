using FrontBuddy.Domain.Abstractions;
using MediatR;

namespace FrontBuddy.Application.Abstractions.Messaging;

public interface ICommand : IRequest<Result>{}

public interface ICommand<TResponse> : IRequest<Result<TResponse>>{}
