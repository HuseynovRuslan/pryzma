using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Meydan.Api.Tests.Infrastructure;
using Meydan.Infrastructure.Persistence;

namespace Meydan.Api.Tests;

/// <summary>
/// The "Bildirçin" brandbook competition and its project "Brend dizaynı" are seeded as drafts: an admin finds them
/// ready to review and publish, the public finds nothing — and the competitions already running are not touched.
/// </summary>
public sealed class BildircinContentTests : IDisposable
{
    private const string Bildircin = DbSeeder.BildircinCompetitionSlug;
    private const string Project = DbSeeder.BrandDesignProjectSlug;

    private readonly MeydanFactory _factory = new() { LaunchContent = true };

    public void Dispose() => _factory.Dispose();

    private static async Task<JsonElement> Json(HttpResponseMessage res)
    {
        Assert.True(res.IsSuccessStatusCode, $"{(int)res.StatusCode}: {await res.Content.ReadAsStringAsync()}");
        return await res.Content.ReadFromJsonAsync<JsonElement>();
    }

    private async Task<HttpClient> AdminAsync()
    {
        var admin = _factory.CreateClient();
        admin.UseToken(await admin.LoginAsync(MeydanFactory.AdminEmail, _factory.AdminPassword));
        return admin;
    }

    [Fact]
    public async Task The_public_sees_nothing_of_the_draft()
    {
        var anonymous = _factory.CreateClient();

        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync($"/api/competitions/{Bildircin}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync($"/api/projects/{Project}")).StatusCode);

        var competitions = await Json(await anonymous.GetAsync("/api/competitions"));
        Assert.DoesNotContain(Bildircin, competitions.EnumerateArray().Select(c => c.GetProperty("slug").GetString()));
        var projects = await Json(await anonymous.GetAsync("/api/projects"));
        Assert.DoesNotContain(Project, projects.EnumerateArray().Select(p => p.GetProperty("slug").GetString()));

        // The competitions already running stay as they were.
        var novxani = await Json(await anonymous.GetAsync($"/api/competitions/{DbSeeder.NovxaniCompetitionSlug}"));
        Assert.Equal("Published", novxani.GetProperty("status").GetString());
        Assert.Equal("Abşeronun simvolları", novxani.GetProperty("project").GetProperty("name").GetString());
    }

    [Fact]
    public async Task The_admin_finds_the_draft_ready_to_review()
    {
        var admin = await AdminAsync();

        var project = (await Json(await admin.GetAsync("/api/admin/projects")))
            .EnumerateArray().Single(p => p.GetProperty("slug").GetString() == Project);
        Assert.Equal("Brend dizaynı", project.GetProperty("name").GetString());
        Assert.Equal("#A04A1C", project.GetProperty("accentColor").GetString());
        Assert.Equal("Draft", project.GetProperty("status").GetString());

        var competition = (await Json(await admin.GetAsync("/api/admin/competitions")))
            .EnumerateArray().Single(c => c.GetProperty("slug").GetString() == Bildircin);
        Assert.Equal("Draft", competition.GetProperty("status").GetString());
        Assert.Equal(project.GetProperty("id").GetInt32(), competition.GetProperty("projectId").GetInt32());
        Assert.Equal("“Bildirçin” brendbook müsabiqəsi", competition.GetProperty("title").GetString());
        Assert.Equal(1, competition.GetProperty("maxSubmissionsPerUser").GetInt32());
        Assert.Equal(JsonValueKind.Null, competition.GetProperty("resultsAnnouncedOn").ValueKind);
        Assert.Equal(
            new DateTimeOffset(2026, 12, 31, 19, 59, 0, TimeSpan.Zero),
            competition.GetProperty("endDate").GetDateTimeOffset());
        Assert.Contains("1-ci yer — 500 AZN + Sertifikat", competition.GetProperty("prize").GetString());

        var id = competition.GetProperty("id").GetInt32();
        var fields = (await Json(await admin.GetAsync($"/api/admin/competitions/{id}/fields")))
            .EnumerateArray().OrderBy(f => f.GetProperty("sortOrder").GetInt32()).ToList();
        Assert.Equal(
            ["title", "idea", "colors", "fonts", "team", "brandbook", "logo", "cover", "notes"],
            fields.Select(f => f.GetProperty("key").GetString()).ToArray());
        Assert.False(fields.Single(f => f.GetProperty("key").GetString() == "team").GetProperty("isRequired").GetBoolean());
        Assert.False(fields.Single(f => f.GetProperty("key").GetString() == "team").GetProperty("isPublicAfterResults").GetBoolean());

        // One file per File field, each of its own kind, within the platform's 10 MB — and the page says the same.
        (string Key, string[] Accept)[] files = [("brandbook", ["pdf"]), ("logo", ["png"]), ("cover", ["png", "jpeg"])];
        foreach (var (key, accept) in files)
        {
            var field = fields.Single(f => f.GetProperty("key").GetString() == key);
            Assert.Equal("File", field.GetProperty("fieldType").GetString());
            using var options = JsonDocument.Parse(field.GetProperty("optionsJson").GetString()!);
            Assert.Equal(1, options.RootElement.GetProperty("maxFiles").GetInt32());
            Assert.Equal(10, options.RootElement.GetProperty("maxFileSizeMb").GetInt32());
            Assert.Equal(accept, options.RootElement.GetProperty("accept").EnumerateArray().Select(x => x.GetString()!).ToArray());
        }
        Assert.Contains("Brendbook: PDF, 18 səhifə, ən çox 10 MB.", competition.GetProperty("requirements").GetString());
    }
}
