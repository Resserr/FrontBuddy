using System.Net.Http.Json;
using System.Text.Json;
using FrontBuddy.Api.Tenancy;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Tests.TestSupport;

/// <summary>
/// Calls the knowledge endpoints as the dev user, with a clinic of a chosen role in the in-memory stores.
/// </summary>
internal sealed class KnowledgeApi : IDisposable
{
    private const string Subject = "dev-admin";
    private const string Email = "admin@frontbuddy.dev";

    public KnowledgeApi()
    {
        var user = Factory.Users.AddUser(Subject, Email);
        UserId = user.Id;
        ClinicId = AddClinic(MembershipRole.Owner, "Dev Clinic Ternopil");
    }

    public ApiFactory Factory { get; } = new();

    public Guid UserId { get; }

    /// <summary>A clinic where the user is Owner.</summary>
    public Guid ClinicId { get; }

    public Guid AddClinic(MembershipRole role, string name = "Clinic")
    {
        var membership = Factory.Memberships.Add(UserId, name, role: role);
        Factory.Knowledge.AddTenant(membership.TenantId, name);
        return membership.TenantId;
    }

    public Task<HttpResponseMessage> SendAsync(HttpMethod method, string url, object? body = null, Guid? clinicId = null, bool sendClinic = true)
    {
        var request = new HttpRequestMessage(method, url);
        request.Headers.Add(TestAuthHandler.SubjectHeader, Subject);
        request.Headers.Add(TestAuthHandler.EmailHeader, Email);
        if (sendClinic)
        {
            request.Headers.Add(TenantContextMiddleware.HeaderName, (clinicId ?? ClinicId).ToString());
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        return Factory.CreateClient().SendAsync(request, TestContext.Current.CancellationToken);
    }

    public static async Task<JsonElement> JsonAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        return document.RootElement.Clone();
    }

    public static async Task<string?> CodeAsync(HttpResponseMessage response) =>
        (await JsonAsync(response)).GetProperty("code").GetString();

    public void Dispose() => Factory.Dispose();
}
