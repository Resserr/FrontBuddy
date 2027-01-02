using System.Text.Json;
using FrontBuddy.Api.Endpoints;
using FrontBuddy.Domain.Abstractions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;

namespace FrontBuddy.Api.Tests.Endpoints;

public sealed class ResultExtensionsTests
{
    private static async Task<(int Status, JsonElement Body)> ExecuteAsync(Error error)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddProblemDetails();
        var context = new DefaultHttpContext
        {
            RequestServices = services.BuildServiceProvider(),
        };
        context.Response.Body = new MemoryStream();

        await error.ToProblem().ExecuteAsync(context);

        context.Response.Body.Position = 0;
        using var document = await JsonDocument.ParseAsync(context.Response.Body, cancellationToken: TestContext.Current.CancellationToken);
        return (context.Response.StatusCode, document.RootElement.Clone());
    }

    [Fact]
    public async Task Plain_error_has_a_code_and_no_field_errors()
    {
        var (status, body) = await ExecuteAsync(new Error("Thing.Conflict", "Conflict", ErrorType.Conflict));

        Assert.Equal(StatusCodes.Status409Conflict, status);
        Assert.Equal("Thing.Conflict", body.GetProperty("code").GetString());
        Assert.False(body.TryGetProperty("errors", out _));
    }

    [Fact]
    public async Task Validation_error_lists_every_field()
    {
        var error = new ValidationError(
        [
            new FieldError("receptionPhone", "Phone.Invalid"),
            new FieldError("mapLink", "Link.NotHttps"),
        ]);

        var (status, body) = await ExecuteAsync(error);

        Assert.Equal(StatusCodes.Status400BadRequest, status);
        Assert.Equal("Validation.Failed", body.GetProperty("code").GetString());
        var errors = body.GetProperty("errors").EnumerateArray().ToList();
        Assert.Equal(2, errors.Count);
        Assert.Equal("receptionPhone", errors[0].GetProperty("field").GetString());
        Assert.Equal("Phone.Invalid", errors[0].GetProperty("code").GetString());
        Assert.Equal("mapLink", errors[1].GetProperty("field").GetString());
        Assert.Equal("Link.NotHttps", errors[1].GetProperty("code").GetString());
    }
}
