using FrontBuddy.Api;
using FrontBuddy.Api.Endpoints;
using FrontBuddy.Api.Endpoints.Knowledge;
using FrontBuddy.Api.Endpoints.Users;
using FrontBuddy.Application;
using FrontBuddy.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddApiLayer(builder.Configuration, builder.Environment);

builder.Services.AddApplicationLayer();

builder.Services.AddInfrastructure(builder.Configuration);

var app = builder.Build();

if (app.Environment.IsDevelopment() && app.Configuration.GetValue<bool>("Database:InitializeOnStartup"))
{
    await app.Services.InitializeDevelopmentDatabaseAsync();
}

app.UseApiPipeline();

app.MapStatusEndpoint();
app.MapMeEndpoint();
app.MapKnowledgeEndpoints();

app.Run();

public partial class Program;
