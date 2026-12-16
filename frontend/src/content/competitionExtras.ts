/**
 * What a single competition's page says beyond what the admin's fields hold: its own three steps, the template a
 * participant starts from, the short reassurances under the button, and a few extra lines in the side panel.
 *
 * Keyed by the competition's slug and read only for that competition — every other page is drawn exactly as before.
 * Nothing here may state a deadline, a prize or a rule the competition itself does not: those are read from the
 * competition, so the admin's edits reach the page unchanged. The panel's file line has to be re-read if the form's
 * File fields are ever changed in the admin.
 */
export interface CompetitionStep {
  title: string
  text: string
}

export interface CompetitionDownload {
  label: string
  /** A file shipped with the site (frontend/public), so it is served as it is and never through the API. */
  href: string
}

export interface CompetitionTemplate {
  /** Paragraphs, separated by an empty line. */
  intro: string
  /** The file a participant downloads and fills in; also offered beside the main button. */
  file: CompetitionDownload
  /** The template's pages, in their order. */
  pages: string[]
  /**
   * True when the template can also be filled in on the site (pages/brandbook): the page then offers it beside the
   * download, at /competitions/:slug/brendbook.
   */
  builder?: boolean
}

export interface CompetitionExtras {
  /** "Necə iştirak etməli?" — replaces the three steps every other competition shows. */
  steps?: CompetitionStep[]
  /** Short lines under the main button. Each must be true of the competition's published rules. */
  reassurance?: string[]
  template?: CompetitionTemplate
  /** The competition's full conditions as one document, offered at the end of its rules. */
  conditions?: CompetitionDownload
  /** The line above the closing button, in place of the one written for nominations. */
  finalText?: string
  /** Extra lines in the side panel, under the deadline and the number of entries. */
  panelFacts?: { label: string; value: string }[]
}

const extras: Record<string, CompetitionExtras> = {
  'bildircin-brendbook': {
    steps: [
      {
        title: 'Şablonu doldurun',
        text: 'Saytda onlayn doldurun və ya 18 səhifəlik PPTX şablonu yükləyin: PowerPoint, Google Slides və Canva-da açılır.',
      },
      {
        title: 'Brendi yaradın',
        text: 'Loqo, rənglər və şriftləri hazırlayın, sonra loqonu şablondakı boş qutu, stəkan, paket və formanın üstünə qoyun.',
      },
      {
        title: 'PDF kimi göndərin',
        text: 'Onlayn şablonda PDF özü yaranır və formaya əlavə olunur. PPTX ilə işləyirsinizsə, PDF kimi saxlayıb «İştirak et» ilə göndərin.',
      },
    ],
    reassurance: ['Pulsuz iştirak', 'Peşəkar olmaq şərt deyil', 'Hazır şablonla işləyirsiniz'],
    template: {
      intro:
        'Şablon 18 səhifədir, 16:9 ölçüsündədir. Səhifələrin sayını, sırasını və başlıqlarını dəyişmək olmaz: siz yalnız boş sahələri doldurursunuz.\n\n' +
        '8–17-ci səhifələrdə boş məhsullar var, loqonu onların üstünə qoyursunuz.',
      file: { label: 'Şablonu yüklə · PPTX', href: '/files/bildircin/Bildircin_brendbook_sablonu.pptx' },
      builder: true,
      pages: [
        'Üz qabığı',
        'Brend ideyası',
        'Əsas loqo',
        'Loqo variantları',
        'Qoruyucu sahə',
        'Rənglər',
        'Şriftlər',
        'Burger qutusu',
        'Bükmə kağızı və kartof qutusu',
        'Stəkan',
        'Kağız paket',
        'İşçi forması',
        'Kuryer çantası',
        'Menyu lövhəsi',
        'Fasad',
        'Instagram postu',
        'Instagram story',
        'Mənbələr',
      ],
    },
    conditions: { label: 'Şərtlər və qaydalar · PDF', href: '/files/bildircin/Bildircin_brendbook_musabiqesi.pdf' },
    finalText: 'Brendbook PDF-ini, loqonu və üz qabığını yükləyin. Göndərdikdən sonra istinad nömrəsi alırsınız.',
    panelFacts: [
      { label: 'Komanda', value: 'ən çox 3 nəfər' },
      { label: 'Fayl', value: 'PDF, 10 MB-a qədər' },
    ],
  },
}

/** Where a competition's online template builder lives (only for a template with `builder`). */
export function builderPath(slug: string): string {
  return `/competitions/${encodeURIComponent(slug)}/brendbook`
}

export function competitionExtras(slug: string): CompetitionExtras | null {
  return extras[slug] ?? null
}
