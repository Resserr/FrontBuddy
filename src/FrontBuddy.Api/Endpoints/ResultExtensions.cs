using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Api.Endpoints;

/// <summary>
/// The one place that maps <see cref="ErrorType"/> to an HTTP status.
/// </summary>
internal static class ResultExtensions
{
    public static IResult ToProblem(this Result result)
    {
        if (result.IsSuccess)
        {
            throw new InvalidOperationException("A successful result can't be converted to a problem.");
        }

        return result.Error.ToProblem();
    }

    public static IResult ToProblem(this Error error)
    {
        var extensions = new Dictionary<string, object?> { ["code"] = error.Code };

        if (error is ValidationError validation)
        {
            extensions["errors"] = validation.Errors
                .Select(fieldError => new { field = fieldError.Field, code = fieldError.Code })
                .ToList();
        }

        return TypedResults.Problem(
            statusCode: StatusCodeFor(error.Type),
            title: error.Name,
            extensions: extensions);
    }

    private static int StatusCodeFor(ErrorType type) => type switch
    {
        ErrorType.Validation => StatusCodes.Status400BadRequest,
        ErrorType.Forbidden => StatusCodes.Status403Forbidden,
        ErrorType.NotFound => StatusCodes.Status404NotFound,
        ErrorType.Conflict => StatusCodes.Status409Conflict,
        _ => StatusCodes.Status500InternalServerError,
    };
}
