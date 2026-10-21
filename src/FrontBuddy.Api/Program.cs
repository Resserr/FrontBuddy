using FrontBuddy.Api.Endpoints;
using FrontBuddy.Application;
using FrontBuddy.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();

builder.Services.AddApplicationLayer();

builder.Services.AddInfrastructure(builder.Configuration);

var app = builder.Build();

app.UseExceptionHandler();
app.MapStatusEndpoint();

app.Run();
