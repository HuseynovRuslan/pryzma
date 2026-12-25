using Meydan.Api.Features.Voting;
using Meydan.Domain.Entities;
using Meydan.Domain.Enums;
using Meydan.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Meydan.Api.Features.Admin;

/// <summary>
/// The works as the admin's printed documents show them — the jury's package, the review of all works, and the public
/// vote's two documents: reference, title, nomination, the public description, the picture the gallery would show,
/// and, for an internal document, the author's name. Never a contact or registration detail.
/// <para>
/// Each work also lists its whole material for an optional appendix: every public picture and every page of every
/// public PDF — files of public fields only, never one an admin hid from the public. A PDF is counted by its pages,
/// rendered as the ballot renders them (<see cref="DocumentPages"/>); the PDF itself is never served.
/// </para>
/// <para>
/// When the card's picture is a PDF, the card shows the page that stands for it — the admin's choice, else the second
/// of two or more pages (the first is often only a cover), else the first: <see cref="SubmissionImages"/> decides, the
/// same for every admin screen. Nothing in the file changes, and the material still lists every page.
/// </para>
/// </summary>
public sealed class PrintItems(MeydanDbContext db, DocumentPages pages)
{
    private sealed record PrintFile(ImageCandidate Candidate, string StoragePath);

    /// <summary>The works with these ids, in this order. The author's name is read only when asked for.</summary>
    public async Task<List<AdminPrintItemDto>> ForAsync(IReadOnlyList<int> ids, bool includeAuthor, CancellationToken ct)
    {
        if (ids.Count == 0) return [];
        var rows = (await db.Submissions.AsNoTracking()
                .Where(s => ids.Contains(s.Id))
                .Select(s => new
                {
                    s.Id, s.ReferenceNumber, s.Title, s.CompetitionId, s.PreviewFileId,
                    s.Competition.HasCategories,
                    Category = s.Category == null ? null : s.Category.Name,
                    Answers = s.Answers.Select(a => new { a.CompetitionFieldId, a.Value }).ToList(),
                    Files = s.Files
                        .Where(f => f.Field != null && f.Field.IsPublicAfterResults && !f.HiddenFromPublic)
                        .Select(f => new PrintFile(
                            new ImageCandidate(f.Id, f.ContentType, f.SortOrder, f.PublicAssetStatus, f.ThumbnailStatus,
                                f.PublicAssetWidth, f.PublicAssetHeight, f.PreviewPage),
                            f.StoragePath))
                        .ToList(),
                })
                .AsSplitQuery()
                .ToListAsync(ct))
            .ToDictionary(r => r.Id);

        // Names only when asked for, in their own query: a document printed without them never reads one.
        var authors = includeAuthor
            ? await db.Submissions.AsNoTracking().Where(s => ids.Contains(s.Id))
                .Select(s => new { s.Id, Name = s.User.FirstName + " " + s.User.LastName })
                .ToDictionaryAsync(x => x.Id, x => x.Name.Trim(), ct)
            : null;

        var competitionIds = rows.Values.Select(r => r.CompetitionId).Distinct().ToList();
        var fields = (await db.CompetitionFields.AsNoTracking()
                .Where(f => competitionIds.Contains(f.CompetitionId) && f.IsPublicAfterResults)
                .OrderBy(f => f.SortOrder).ThenBy(f => f.Id)
                .Select(f => new { f.Id, f.CompetitionId, f.Label, f.FieldType, f.IsSubmissionTitle })
                .ToListAsync(ct))
            .ToLookup(f => f.CompetitionId);

        var items = new List<AdminPrintItemDto>(ids.Count);
        foreach (var id in ids)
        {
            if (!rows.TryGetValue(id, out var r)) continue;
            var publicFields = fields[r.CompetitionId].ToList();
            string? Answer(int fieldId) =>
                r.Answers.FirstOrDefault(a => a.CompetitionFieldId == fieldId)?.Value is { } v && !string.IsNullOrWhiteSpace(v)
                    ? v.Trim()
                    : null;

            // The same field the ballot's card describes a work with (PublicVoting.Gate.ConceptFieldId).
            var concept = publicFields.FirstOrDefault(f => f.FieldType == CompetitionFieldType.LongText && !f.IsSubmissionTitle);
            var facts = publicFields
                .Where(f => f.FieldType == CompetitionFieldType.Select && !f.IsSubmissionTitle)
                .Select(f => (f.Label, Value: Answer(f.Id)))
                .Where(x => x.Value is not null)
                .Select(x => new AdminPrintFactDto(x.Label, x.Value!))
                .ToList();

            var counts = await SubmissionImages.PdfPageCountsAsync(r.Files.Select(f => (f.Candidate, f.StoragePath)), pages, ct);
            // The gallery's choice, in the gallery's order — for a PDF, the page that stands for it (SubmissionImages).
            var image = SubmissionImages.Pick(r.PreviewFileId, r.Files.Select(f => f.Candidate), counts);
            var (material, pdfPages) = Material(r.PreviewFileId, r.Files, counts);

            items.Add(new AdminPrintItemDto(
                r.Id, r.ReferenceNumber, r.Title, r.HasCategories ? r.Category : null, facts,
                concept?.Label, concept is null ? null : Answer(concept.Id), image, authors?.GetValueOrDefault(r.Id),
                pdfPages, material));
        }
        return items;
    }

    /// <summary>
    /// For the admin's own print of a selection: the main picture of works that have none in a public field, taken from
    /// their files in fields not marked public. The form's order decides: a form asks for the main visual before any
    /// further pictures, while participants upload in any order. Such a file is still on no public page, in no jury
    /// document and not in the appendix; this only fills the card's picture. Works with a public file are left alone
    /// (their copy is not ready, or failed), and so is a file an admin hid.
    /// </summary>
    public async Task<Dictionary<int, AdminPrintImageDto>> PrivatePicturesAsync(IReadOnlyList<int> withoutPicture, CancellationToken ct)
    {
        var pictures = new Dictionary<int, AdminPrintImageDto>();
        if (withoutPicture.Count == 0) return pictures;
        var files = await PrivateFiles(withoutPicture)
            .Select(f => new
            {
                f.SubmissionId, FieldId = f.Field!.Id, FieldOrder = f.Field.SortOrder,
                File = new PrintFile(
                    new ImageCandidate(f.Id, f.ContentType, f.SortOrder, f.PublicAssetStatus, f.ThumbnailStatus,
                        f.PublicAssetWidth, f.PublicAssetHeight, f.PreviewPage),
                    f.StoragePath),
            })
            .ToListAsync(ct);
        foreach (var field in files.OrderBy(f => f.FieldOrder).ThenBy(f => f.FieldId).GroupBy(f => (f.SubmissionId, f.FieldId), f => f.File))
        {
            // The first field with a usable copy stands for the work; a later one only when the earlier has none.
            if (pictures.ContainsKey(field.Key.SubmissionId)) continue;
            var counts = await SubmissionImages.PdfPageCountsAsync(field.Select(f => (f.Candidate, f.StoragePath)), pages, ct);
            if (SubmissionImages.Pick(null, field.Select(f => f.Candidate), counts) is { } image)
                pictures[field.Key.SubmissionId] = image;
        }
        return pictures;
    }

    /// <summary>
    /// Which file fields of these works — ones without a public picture — are not marked public, per competition, so the
    /// page can name the setting.
    /// </summary>
    public async Task<List<AdminPrintPrivateFilesDto>> PrivateFilesAsync(IReadOnlyList<int> works, CancellationToken ct)
    {
        if (works.Count == 0) return [];
        var files = await PrivateFiles(works)
            .Select(f => new
            {
                f.SubmissionId, FieldId = f.Field!.Id, f.Field.Label, f.Field.SortOrder,
                f.Field.CompetitionId, Competition = f.Field.Competition.Title,
            })
            .Distinct()
            .ToListAsync(ct);
        return files
            .GroupBy(f => (f.CompetitionId, f.Competition))
            .OrderBy(g => g.Key.CompetitionId)
            .Select(g => new AdminPrintPrivateFilesDto(
                g.Key.CompetitionId, g.Key.Competition,
                g.OrderBy(f => f.SortOrder).ThenBy(f => f.FieldId).DistinctBy(f => f.FieldId).Select(f => f.Label).ToList(),
                g.Select(f => f.SubmissionId).Distinct().Count()))
            .ToList();
    }

    /// <summary>How many further pictures a work's page has room for.</summary>
    private const int MorePictures = 3;

    /// <summary>
    /// The answers an admin may add to the print, in the form's order: written ones and choices that are not on the
    /// sheet already (the title, the public description, public choices). Links and tick boxes say nothing on paper.
    /// </summary>
    public async Task<List<AdminPrintFieldDto>> FieldChoicesAsync(int competitionId, CancellationToken ct)
    {
        var fields = await db.CompetitionFields.AsNoTracking()
            .Where(f => f.CompetitionId == competitionId && !f.IsSubmissionTitle)
            .OrderBy(f => f.SortOrder).ThenBy(f => f.Id)
            .Select(f => new { f.Id, f.Label, f.FieldType, f.IsPublicAfterResults })
            .ToListAsync(ct);
        var concept = fields.FirstOrDefault(f => f.IsPublicAfterResults && f.FieldType == CompetitionFieldType.LongText);
        return fields
            .Where(f => f.Id != concept?.Id && f.FieldType is CompetitionFieldType.ShortText or CompetitionFieldType.LongText
                or CompetitionFieldType.Number or CompetitionFieldType.Select or CompetitionFieldType.Date)
            .Where(f => !(f.IsPublicAfterResults && f.FieldType == CompetitionFieldType.Select))
            .Select(f => new AdminPrintFieldDto(f.Id, f.Label))
            .ToList();
    }

    /// <summary>
    /// What the admin asked for beyond the card, for the admin's own print only: the chosen fields' answers and the
    /// work's further pictures — of private fields too, because the admin ticked them for this one document. Nothing
    /// becomes public by it. A file an admin hid stays out, and so does one without a safe copy.
    /// </summary>
    public async Task<List<AdminPrintExtraDto>> ExtrasAsync(
        IReadOnlyList<AdminPrintItemDto> items, IReadOnlyList<AdminPrintFieldDto> chosen, bool morePictures, CancellationToken ct)
    {
        if (items.Count == 0 || (chosen.Count == 0 && !morePictures)) return [];
        var works = items.Select(i => i.Id).ToList();
        var fieldIds = chosen.Select(f => f.Id).ToList();
        var answers = chosen.Count == 0
            ? new Dictionary<(int, int), string>()
            : (await db.SubmissionAnswers.AsNoTracking()
                .Where(a => works.Contains(a.SubmissionId) && fieldIds.Contains(a.CompetitionFieldId) && a.Value != null)
                .Select(a => new { a.SubmissionId, a.CompetitionFieldId, a.Value })
                .ToListAsync(ct))
            .Where(a => !string.IsNullOrWhiteSpace(a.Value))
            .ToDictionary(a => (a.SubmissionId, a.CompetitionFieldId), a => a.Value!.Trim());
        var pictures = morePictures ? await MorePicturesAsync(items, works, ct) : new Dictionary<int, List<AdminPrintImageDto>>();

        var extras = new List<AdminPrintExtraDto>();
        foreach (var id in works)
        {
            var details = chosen.Where(f => answers.ContainsKey((id, f.Id)))
                .Select(f => new AdminPrintFactDto(f.Label, answers[(id, f.Id)])).ToList();
            var further = pictures.GetValueOrDefault(id) ?? [];
            if (details.Count > 0 || further.Count > 0) extras.Add(new AdminPrintExtraDto(id, details, further));
        }
        return extras;
    }

    private async Task<Dictionary<int, List<AdminPrintImageDto>>> MorePicturesAsync(
        IReadOnlyList<AdminPrintItemDto> items, IReadOnlyList<int> works, CancellationToken ct)
    {
        var shown = items.Where(i => i.Image is not null).Select(i => i.Image!.FileId).ToList();
        var files = await db.SubmissionFiles.AsNoTracking()
            .Where(f => works.Contains(f.SubmissionId) && f.Field != null && !f.HiddenFromPublic && !shown.Contains(f.Id)
                && f.PublicAssetStatus == PublicAssetStatus.Ready)
            .OrderBy(f => f.Field!.SortOrder).ThenBy(f => f.Field!.Id).ThenBy(f => f.SortOrder).ThenBy(f => f.Id)
            .Select(f => new
            {
                f.SubmissionId,
                File = new PrintFile(
                    new ImageCandidate(f.Id, f.ContentType, f.SortOrder, f.PublicAssetStatus, f.ThumbnailStatus,
                        f.PublicAssetWidth, f.PublicAssetHeight, f.PreviewPage),
                    f.StoragePath),
            })
            .ToListAsync(ct);
        var result = new Dictionary<int, List<AdminPrintImageDto>>();
        foreach (var work in files.GroupBy(f => f.SubmissionId, f => f.File))
        {
            var kept = work.Take(MorePictures).ToList();
            var counts = await SubmissionImages.PdfPageCountsAsync(kept.Select(f => (f.Candidate, f.StoragePath)), pages, ct);
            result[work.Key] = kept.Select(f => SubmissionImages.Pick(null, [f.Candidate], counts)).OfType<AdminPrintImageDto>().ToList();
        }
        return result;
    }

    /// <summary>These works' files in fields not marked public: none an admin hid, none of a work with a public file.</summary>
    private IQueryable<SubmissionFile> PrivateFiles(IReadOnlyList<int> works) =>
        db.SubmissionFiles.AsNoTracking()
            .Where(f => works.Contains(f.SubmissionId) && f.Field != null && !f.Field.IsPublicAfterResults && !f.HiddenFromPublic)
            .Where(f => !f.Submission.Files.Any(x => x.Field != null && x.Field.IsPublicAfterResults && !x.HiddenFromPublic));

    /// <summary>
    /// The work's whole material in the gallery's reading order — the chosen picture, the other pictures, then each
    /// PDF page by page — and how many PDF pages there are. A file whose safe copy is not ready is left out.
    /// </summary>
    private static (List<AdminPrintMaterialDto> Material, int PdfPages) Material(
        int? previewFileId, IReadOnlyList<PrintFile> files, IReadOnlyDictionary<int, int> pdfCounts)
    {
        var material = new List<AdminPrintMaterialDto>();
        var pdfPages = 0;
        var ordered = files
            .OrderBy(f => f.Candidate.Id == previewFileId ? 0 : f.Candidate.ContentType.StartsWith("image/", StringComparison.Ordinal) ? 1 : 2)
            .ThenBy(f => f.Candidate.SortOrder).ThenBy(f => f.Candidate.Id);
        foreach (var f in ordered)
        {
            var c = f.Candidate;
            var ready = c.PublicAssetStatus == PublicAssetStatus.Ready;
            if (c.ContentType == "application/pdf")
            {
                if (!ready || !pdfCounts.TryGetValue(c.Id, out var count)) continue;
                pdfPages += count;
                for (var p = 1; p <= count; p++) material.Add(new AdminPrintMaterialDto(c.Id, "pdf", p, count));
            }
            else if (ready)
            {
                material.Add(new AdminPrintMaterialDto(c.Id, "image", 1, 1));
            }
        }
        return (material, pdfPages);
    }
}
