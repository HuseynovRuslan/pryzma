using System.Text.Json;

namespace Meydan.Infrastructure.Persistence;

/// <summary>
/// The words of the "Bildirçin" brandbook competition, as the organiser supplied them on 15 December 2026. Written
/// once by the seeder, as a draft nobody outside the admin sees; every word, date and form field is the admin's to
/// edit afterwards, and the competition is only public once an admin publishes it (and its project).
///
/// The file sizes in the participation text are not typed: they come from <see cref="FileSizeMb"/>, the same number
/// the form's File fields are given, so the page cannot promise what the validator would refuse. The organiser asked
/// for 30 MB; the platform-wide ceiling is 10 MB (Uploads:MaxFileSizeMb), which a field can only narrow, never widen.
/// </summary>
internal static class BildircinCompetitionContent
{
    /// <summary>Every file of an entry, held to the platform's own ceiling.</summary>
    public const int FileSizeMb = 10;

    public const string ProjectName = "Brend dizaynı";

    /// <summary>The project's line under its tile — a label, so no full stop.</summary>
    public const string ProjectShortDescription =
        "Yeni brendlər üçün loqo, rəng, şrift və qablaşdırmadan ibarət vizual kimlik müsabiqələri";

    public const string ProjectAccentColor = "#A04A1C";

    public const string Title = "“Bildirçin” brendbook müsabiqəsi";

    /// <summary>The lede under the title — a label, so no full stop.</summary>
    public const string ShortDescription =
        "Yeni fast food brendi «Bildirçin» üçün loqo, rənglər, şriftlər və qablaşdırmadan ibarət vahid vizual "
        + "kimliyin — brendbukun hazırlanması üçün açıq müsabiqə";

    public const string Description =
        "«Bildirçin» yeni açılan fast food brendidir. Brendin hələ loqosu, rəngləri və qablaşdırması yoxdur: onları "
        + "bu müsabiqədə birlikdə yaradırıq.\n\n"
        + "Brendbook brendin qaydalar kitabıdır. Orada loqonun necə görünməsi, hansı rənglərin və şriftlərin "
        + "işlədilməsi, brendin qutuda, stəkanda, menyuda və fasadda necə tətbiq olunması yazılır. Məqsəd budur ki, "
        + "kim hazırlasa da, brend hər yerdə eyni görünsün.\n\n"
        + "Bütün iştirakçılar PRYZMA-nın verdiyi eyni şablonu doldurur. Belə olanda işlər ədalətli müqayisə olunur.";

    /// <summary>Who may enter, the files, and how many entries — the "İştirak tələbləri" section.</summary>
    public static readonly string Requirements =
        "Müsabiqəyə qrafik dizaynerlər, illüstratorlar, tələbələr və yaradıcı gənclər müraciət edə bilər. Peşəkar "
        + "olmaq şərt deyil: əsas olan ideya və səliqəli sistemdir.\n\n"
        + "Fərdi və ya ən çox 3 nəfərlik komanda ilə iştirak etmək olar.\n\n"
        + "Süni intellektdən ideya və eskiz üçün istifadə etmək olar, amma loqonun son variantını özünüz "
        + "hazırlamalısınız. İstifadə etdiyiniz aləti şablonun «Mənbələr» səhifəsində göstərin.\n\n"
        + "Fayllar\n"
        + $"Brendbook: PDF, 18 səhifə, ən çox {FileSizeMb} MB.\n"
        + "Loqo: PNG, şəffaf fonda, eni ən azı 2000 px.\n"
        + "Üz qabığı: şablonun 1-ci səhifəsinin şəkli, JPG və ya PNG.\n"
        + "Qaliblər nəticədən sonra 5 iş günü ərzində loqonun vektor faylını (SVG, PDF və ya AI) göndərir.\n\n"
        + "Təqdimatların sayı\n"
        + "Bir iştirakçı və ya komanda yalnız bir iş göndərə bilər.";

    public const string Rules =
        "Şablonun səhifə sayını, sırasını və başlıqlarını dəyişməyin.\n"
        + "Boz göstəriş mətnlərini və boz çərçivələri silin.\n"
        + "Faylda adınız, telefonunuz və sosial şəbəkəniz olmasın: münsiflər müəllifi bilməməlidir.\n"
        + "Ən çox 5 rəng və 2 şrift işlədin. Şriftlər pulsuz olmalı və ə, ğ, ı, ö, ü, ç, ş hərflərini göstərməlidir.\n"
        + "Təqdim olunan iş iştirakçının öz yaradıcı işi olmalıdır. Köçürülmüş və ya tanınmış brendə bənzəyən iş "
        + "kənarlaşdırılır.\n"
        + "Bütün mətnlər Azərbaycan dilində olmalıdır.\n"
        + "Təşkilatçı qaydalara uyğun olmayan işi qiymətləndirmədən kənarlaşdıra bilər.";

    /// <summary>
    /// What the entries are judged on. The middle block is one criterion per line — "name — question — N bal" — which
    /// the page sets as a table; the platform computes nothing from it. The 70/30 split is a statement of how the
    /// organiser will decide, not something the site calculates: the site's jury and public podiums stay separate.
    /// </summary>
    public const string JudgingCriteria =
        "Qalibi əsasən münsiflər seçir: yekun balın 70%-i münsiflərdən, 30%-i ictimai səsvermədən gəlir.\n\n"
        + "Fast food-a uyğunluq — Qutuda, stəkanda və uzaqdan tanınırmı? — 25 bal\n"
        + "Sistemlilik — Loqo, rəng və şrift hər yerdə bir-birinə uyğundurmu? — 25 bal\n"
        + "Tətbiq oluna bilmə — 1–2 rəngli ucuz çapda da işləyirmi? — 20 bal\n"
        + "Aydınlıq — Başqa dizayner bu sənədlə işləyə bilərmi? — 20 bal\n"
        + "Səliqə — Təqdimat səliqəli və oxunaqlıdırmı? — 10 bal\n\n"
        + "Münsiflər ən yaxşı 10 işi seçir, bu işlər 7 gün saytda ictimai səsverməyə çıxarılır. Münsif balı və "
        + "səslər toplanır, ən yüksək bal alan 3 iş qalib olur.";

    public const string UsageTerms =
        "İştirakçı təqdim etdiyi işin müəllifi olduğunu və üçüncü şəxslərin hüquqlarını pozmadığını təsdiq edir.\n\n"
        + "Mükafat qalib müqaviləni imzalayıb vektor faylları təqdim edəndən sonra ödənilir.\n\n"
        + "1-ci yerin işi «Bildirçin» brendinə keçir: brend onu dəyişə, çap edə və qeydiyyata ala bilər. Müəllifin "
        + "adı qalır, işi portfoliosunda göstərə bilər.\n\n"
        + "Digər işlərin hüquqları müəllifdə qalır. PRYZMA onları müəllif göstərilməklə sərgi və elanlarda nümayiş "
        + "etdirə bilər.";

    /// <summary>Places the page reads as places (and adds up to the 1000 AZN fund); the rest is the note under them.</summary>
    public const string Prize =
        "1-ci yer — 500 AZN + Sertifikat\n2-ci yer — 300 AZN + Sertifikat\n3-cü yer — 200 AZN + Sertifikat\n\n"
        + "Tətbiq imkanı\nQalib brendbook «Bildirçin» brendinin qablaşdırmasında, menyusunda, fasadında və işçi "
        + "formasında real tətbiq olunacaq. Müəllifin adı göstəriləcək.";

    /// <summary>Entries open on 15 December 2026, Baku time.</summary>
    public static readonly DateTimeOffset StartDate = new(2026, 12, 15, 0, 0, 0, TimeSpan.FromHours(4));

    /// <summary>The last minute of 31 December 2026, Baku time.</summary>
    public static readonly DateTimeOffset EndDate = new(2026, 12, 31, 23, 59, 0, TimeSpan.FromHours(4));

    public const string IdeaHelp = "Brend nəyi ifadə edir? Loqonun, rənglərin və şriftlərin ideyasını qısa izah edin.";

    public const string ColorsHelp = "Brendbookdakı rənglərin HEX kodları, ən çox 5 rəng. Məsələn: #C0392B, #F6E7CF";

    public const string FontsHelp = "Ən çox 2 pulsuz şrift. Məsələn: Montserrat, Poppins";

    public const string TeamHelp =
        "Komanda ilə iştirak edirsinizsə, digər üzvlərin adını və soyadını yazın: sizinlə birlikdə ən çox 3 nəfər. "
        + "Fərdi iştirak edirsinizsə, boş saxlayın.";

    public static readonly string BrandbookHelp = $"PDF, 18 səhifə, ən çox {FileSizeMb} MB.";

    public const string LogoHelp = "PNG, şəffaf fonda, eni ən azı 2000 px.";

    public const string CoverHelp = "Şablonun 1-ci səhifəsinin şəkli, JPG və ya PNG.";

    /// <summary>One file of the given kinds, within the platform's ceiling.</summary>
    public static string OneFile(params string[] accept) =>
        JsonSerializer.Serialize(new { maxFiles = 1, maxFileSizeMb = FileSizeMb, accept });
}
