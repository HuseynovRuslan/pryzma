using System.Text.RegularExpressions;

namespace Meydan.Api.Features.Admin;

/// <summary>
/// The names of the marks on a competition's printed sheet, read from the criteria it published: a plain list with one
/// "Ad: izah" per line ("Reallıq: yolkanı düzəltmək mümkündür"). The works are then judged on paper by what their
/// authors were told. Any other text — an introduction, weights, a paragraph — is left alone (an empty list): the
/// sheet keeps its usual three rather than guess.
/// </summary>
public static partial class PrintCriteria
{
    private const int Fewest = 2;
    private const int Most = 6;

    public static IReadOnlyList<string> From(string? published)
    {
        var lines = (published ?? "").Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (lines.Length is < Fewest or > Most) return [];
        var names = lines.Select(l => Line().Match(l)).Where(m => m.Success).Select(m => m.Groups["name"].Value.Trim()).ToList();
        return names.Count == lines.Length && names.Distinct(StringComparer.OrdinalIgnoreCase).Count() == names.Count ? names : [];
    }

    /// <summary>A short name, a colon, then its explanation; a list mark before it is not part of the name.</summary>
    [GeneratedRegex(@"^[-•*–\s]*(?<name>[^:\s][^:]{1,29}):\s+\S")]
    private static partial Regex Line();
}
