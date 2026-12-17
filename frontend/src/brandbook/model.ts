/**
 * The online brandbook builder: what a participant fills in, page by page, in place of the 18-slide PPTX template.
 *
 * The shape follows the template one to one (see public/files/bildircin/Bildircin_brendbook_sablonu.pptx): the
 * same pages, in the same order, asking for the same things. Pictures (logos, fonts, own mockups) are kept apart
 * as Blobs in {@link Assets}, so the project itself stays small, plain JSON.
 */

export const PAGE_TITLES = [
  'Üz qabığı',
  'Brend ideyası',
  'Əsas loqo',
  'Loqo variantları',
  'Qoruyucu sahə və minimum ölçü',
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
] as const

export const PAGE_COUNT = PAGE_TITLES.length

/** The ten pages that show the brand on a product, in page order (pages 8–17). */
export const MOCKUPS = ['box', 'wrap', 'cup', 'bag', 'uniform', 'courier', 'menu', 'facade', 'post', 'story'] as const
export type MockupId = (typeof MOCKUPS)[number]

/** The page index (0-based) a mockup is drawn on. */
export const mockupPage = (id: MockupId) => 7 + MOCKUPS.indexOf(id)

/** What the template asks of each product page — shown in the builder as the task, never printed in the PDF. */
export const MOCKUP_TASKS: Record<MockupId, string> = {
  box: 'Loqo qutunun qapağına düşür. Qutunun rəngini palitranızdan seçin.',
  wrap: 'Bükmə kağızında naxış, kartof qutusunun ön üzündə loqo.',
  cup: 'Loqo stəkanın gövdəsinə düşür. Gövdə və qapaq rəngini seçin.',
  bag: 'Loqo paketin ön üzünə düşür. Paketin rəngini seçin.',
  uniform: 'Loqo köynəyin döşünə, papağın önünə və önlüyə düşür.',
  courier: 'Loqo çantanın ön üzünə düşür. Çantanın rəngini seçin.',
  menu: 'Üç lövhə: loqo və şüar, 3–4 məhsulun adı və qiyməti, günün təklifi.',
  facade: 'Loqo fasad lövhəsinə düşür: uzaqdan oxunmalıdır. Tentin rəngini seçin.',
  post: '4:5 (1080×1350) post dizaynınızı yükləyin; yükləməsəniz, loqo və başlıqdan sadə post qurulur.',
  story: '9:16 (1080×1920) story dizaynınızı yükləyin; yükləməsəniz, loqo və başlıqdan sadə story qurulur.',
}

/** Where a participant's own design is printed on each product (said under the upload field). */
export const PRINT_PLACE: Record<MockupId, string> = {
  box: 'qutunun qapağına',
  wrap: 'bükmə kağızına',
  cup: 'stəkanların gövdəsinə',
  bag: 'paketin ön üzünə',
  uniform: 'köynəyin önünə',
  courier: 'çantanın ön üzünə',
  menu: '1-ci lövhəyə',
  facade: 'vitrindəki afişaya',
  post: 'postun özünə',
  story: 'story-nin özünə',
}

/** Products where an own design covers one part only, so the logo still goes on the rest. */
export const PRINT_KEEPS_LOGO: ReadonlySet<MockupId> = new Set(['wrap', 'uniform', 'facade'])

export type LogoChoice = 'main' | 'icon' | 'mono'

export interface MockupSettings {
  /** Index into {@link Project.colors} for the product's main surface. */
  surface: number
  /** Index into {@link Project.colors} for the second colour (lid, awning stripes, straps). */
  detail: number
  logo: LogoChoice
  /** 0.6–1.4: how large the logo sits on the product. */
  scale: number
  /** «Qısa izah (istəyə bağlı)»: one or two sentences under the picture. */
  note: string
}

export interface BrandColor {
  name: string
  hex: string
  /** Typed by the participant; empty means "work it out from the HEX". */
  cmyk: string
  usage: string
}

export type FontSource = 'archivo' | 'schibsted' | 'upload'

export interface FontChoice {
  source: FontSource
  /** The font's name as the brandbook prints it. */
  name: string
  /** «Mənbə və lisenziya». */
  license: string
  link: string
}

export interface MenuItem {
  name: string
  price: string
}

export interface SourceRow {
  name: string
  link: string
  license: string
}

export interface Project {
  version: 1
  /** «İşin adı» — the entry's title on the participation form. */
  title: string
  /** The brand's name as the participant writes it: the cover, every page's footer, Instagram, the PDF's name. */
  brandName: string
  idea: string
  keywords: string[]
  /** -1 for white, otherwise an index into colors. */
  coverBackground: number
  showBrandName: boolean
  colors: BrandColor[]
  fonts: { heading: FontChoice; body: FontChoice }
  clearSpace: { x: string; printMm: string; screenPx: string }
  mockups: Record<MockupId, MockupSettings>
  menu: { tagline: string; items: MenuItem[] }
  social: { handle: string; headline: string }
  sources: { images: SourceRow; icons: SourceRow; ai: { tool: string; purpose: string } }
}

/** Pictures and font files the participant adds; kept beside the project, never inside it. */
export interface Assets {
  main?: Blob
  icon?: Blob
  mono?: Blob
  headingFont?: Blob
  bodyFont?: Blob
  /** Own pictures that replace a product drawing (or fill the Instagram post / story). */
  own: Partial<Record<MockupId, Blob>>
}

export const BRAND_NAME = 'Bildirçin'
export const MAX_BRAND_NAME = 40
export const MAX_IDEA_WORDS = 80
export const MIN_KEYWORDS = 3
export const MAX_COLORS = 5
export const MIN_COLORS = 2

const builtInFont = (source: Exclude<FontSource, 'upload'>): Pick<FontChoice, 'name' | 'license' | 'link'> =>
  source === 'archivo'
    ? { name: 'Archivo', license: 'SIL Open Font License 1.1', link: 'fonts.google.com/specimen/Archivo' }
    : {
        name: 'Schibsted Grotesk',
        license: 'SIL Open Font License 1.1',
        link: 'fonts.google.com/specimen/Schibsted+Grotesk',
      }

export function fontDefaults(source: FontSource): Pick<FontChoice, 'name' | 'license' | 'link'> {
  return source === 'upload' ? { name: '', license: '', link: '' } : builtInFont(source)
}

const mockup = (surface: number, detail: number, logo: LogoChoice = 'main'): MockupSettings => ({
  surface,
  detail,
  logo,
  scale: 1,
  note: '',
})

export function emptyProject(): Project {
  return {
    version: 1,
    title: '',
    brandName: BRAND_NAME,
    idea: '',
    keywords: ['', '', '', '', ''],
    coverBackground: -1,
    showBrandName: false,
    colors: [
      { name: '', hex: '#C0392B', cmyk: '', usage: '' },
      { name: '', hex: '#F6E7CF', cmyk: '', usage: '' },
    ],
    fonts: {
      heading: { source: 'archivo', ...builtInFont('archivo') },
      body: { source: 'schibsted', ...builtInFont('schibsted') },
    },
    clearSpace: { x: '', printMm: '', screenPx: '' },
    // The full-colour logo goes on the light second colour, the one-colour one on the main colour: a logo drawn
    // in its own main colour would vanish on a surface of that colour.
    mockups: {
      box: mockup(1, 0),
      wrap: mockup(1, 0, 'icon'),
      cup: mockup(1, 0),
      bag: mockup(1, 0),
      uniform: mockup(0, 1, 'mono'),
      courier: mockup(0, 1, 'mono'),
      menu: mockup(1, 0),
      facade: mockup(0, 1, 'mono'),
      post: mockup(1, 0),
      story: mockup(0, 1, 'mono'),
    },
    menu: {
      tagline: '',
      items: [
        { name: '', price: '' },
        { name: '', price: '' },
        { name: '', price: '' },
        { name: '', price: '' },
      ],
    },
    social: { handle: '', headline: '' },
    sources: {
      images: { name: '', link: '', license: '' },
      icons: { name: '', link: '', license: '' },
      ai: { tool: '', purpose: '' },
    },
  }
}

/** Fills in anything an older saved project lacks, so a draft from yesterday still opens after an update. */
export function upgradeProject(saved: unknown): Project {
  const base = emptyProject()
  if (!saved || typeof saved !== 'object') return base
  const p = saved as Partial<Project>
  return {
    ...base,
    ...p,
    version: 1,
    keywords: [...(p.keywords ?? []), ...base.keywords].slice(0, 5),
    colors: p.colors?.length ? p.colors.slice(0, MAX_COLORS) : base.colors,
    fonts: { heading: { ...base.fonts.heading, ...p.fonts?.heading }, body: { ...base.fonts.body, ...p.fonts?.body } },
    clearSpace: { ...base.clearSpace, ...p.clearSpace },
    mockups: Object.fromEntries(
      MOCKUPS.map((id) => [id, { ...base.mockups[id], ...p.mockups?.[id] }]),
    ) as Record<MockupId, MockupSettings>,
    menu: { ...base.menu, ...p.menu, items: (p.menu?.items ?? base.menu.items).slice(0, 4) },
    social: { ...base.social, ...p.social },
    sources: {
      images: { ...base.sources.images, ...p.sources?.images },
      icons: { ...base.sources.icons, ...p.sources?.icons },
      ai: { ...base.sources.ai, ...p.sources?.ai },
    },
  }
}

// ---- Colour ------------------------------------------------------------------------------------------------------

/** "#c0392b", "c0392b", "#C39" → "#C0392B"; anything else → null. */
export function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(raw)) return `#${raw.split('').map((c) => c + c).join('')}`.toUpperCase()
  if (/^[0-9a-f]{6}$/i.test(raw)) return `#${raw}`.toUpperCase()
  return null
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex) ?? '#000000'
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

/** A plain device conversion, as design tools show it before a printer's profile is applied. */
export function hexToCmyk(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255)
  const k = 1 - Math.max(r, g, b)
  if (k >= 1) return '0 / 0 / 0 / 100'
  const part = (v: number) => Math.round(((1 - v - k) / (1 - k)) * 100)
  return `${part(r)} / ${part(g)} / ${part(b)} / ${Math.round(k * 100)}`
}

/** How far apart two colours look, roughly (0 = the same, ~440 = black and white). */
export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a)
  const [r2, g2, b2] = hexToRgb(b)
  // The "redmean" weighting: cheap, and close enough to how far apart two colours look.
  const rm = (r1 + r2) / 2
  return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2) / 3
}

/** WCAG relative luminance, 0–1. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Ink or white, whichever reads better on the given background. */
export function readableOn(hex: string): string {
  const l = luminance(hex)
  return (1.05 / (l + 0.05)) >= ((l + 0.05) / (0.0114 + 0.05)) ? '#FFFFFF' : '#161616'
}

/** The colour at an index, or the first one, or a neutral — so a removed colour never leaves a hole. */
export function colorAt(p: Project, index: number): string {
  if (index < 0) return '#FFFFFF'
  return normalizeHex(p.colors[index]?.hex ?? '') ?? normalizeHex(p.colors[0]?.hex ?? '') ?? '#C0392B'
}

// ---- Text --------------------------------------------------------------------------------------------------------

export function wordCount(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean)
  return words.length
}

// ---- Brand name ----------------------------------------------------------------------------------------------------

const LATIN: Record<string, string> = {
  ə: 'e', ç: 'c', ş: 's', ğ: 'g', ı: 'i', ö: 'o', ü: 'u',
  Ə: 'E', Ç: 'C', Ş: 'S', Ğ: 'G', İ: 'I', Ö: 'O', Ü: 'U',
}

/** Azerbaijani letters to plain Latin ("Çörək" → "Corek"), for file names and an Instagram name. */
function toLatin(s: string): string {
  return s
    .replace(/[əçşğıöüƏÇŞĞİÖÜ]/g, (ch) => LATIN[ch])
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** The brand's name as the pages show it; an empty field falls back to the competition's own brand. */
export function brandNameOf(p: Project): string {
  return (p.brandName ?? '').replace(/\s+/g, ' ').trim() || BRAND_NAME
}

/** The Instagram name the mockups show: the participant's own, or one made from the brand's name. */
export function handleOf(p: Project): string {
  const own = p.social.handle.trim().replace(/^@/, '')
  if (own) return own
  return toLatin(brandNameOf(p)).toLowerCase().replace(/[^a-z0-9._]+/g, '') || 'brend'
}

/** The start of the files' names: "Bildircin", "Corek_Evi". */
export function fileStem(p: Project): string {
  return (
    toLatin(brandNameOf(p))
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Brend'
  )
}

// ---- Readiness ---------------------------------------------------------------------------------------------------

export interface Missing {
  /** The builder section that fixes it. */
  section: SectionId
  text: string
}

export type SectionId =
  | 'logo'
  | 'cover'
  | 'idea'
  | 'colors'
  | 'fonts'
  | 'space'
  | 'products'
  | 'menu'
  | 'social'
  | 'sources'
  | 'send'

/**
 * What still stands between the draft and a brandbook the template would accept. The PDF can be downloaded at any
 * time; taking part needs this list to be empty (the title only matters for the participation form).
 */
export function missingItems(p: Project, a: Assets, { forEntry = false } = {}): Missing[] {
  const out: Missing[] = []
  if (!a.main) out.push({ section: 'logo', text: 'Əsas loqonu yükləyin.' })
  if (!p.idea.trim()) out.push({ section: 'idea', text: 'Brend ideyasını yazın.' })
  else if (wordCount(p.idea) > MAX_IDEA_WORDS)
    out.push({ section: 'idea', text: `Brend ideyası ən çox ${MAX_IDEA_WORDS} söz olmalıdır.` })
  if (p.keywords.filter((k) => k.trim()).length < MIN_KEYWORDS)
    out.push({ section: 'idea', text: `Ən azı ${MIN_KEYWORDS} açar söz yazın.` })
  const valid = p.colors.filter((c) => normalizeHex(c.hex))
  if (valid.length < MIN_COLORS || p.colors.length !== valid.length)
    out.push({ section: 'colors', text: 'Rənglərin HEX kodlarını düzgün yazın (ən azı 2 rəng).' })
  if (p.colors.slice(0, MIN_COLORS).some((c) => !c.name.trim()))
    out.push({ section: 'colors', text: 'Əsas rənglərə ad verin.' })
  for (const [key, label] of [
    ['heading', 'Başlıq'],
    ['body', 'Mətn'],
  ] as const) {
    const f = p.fonts[key]
    if (f.source === 'upload' && !(key === 'heading' ? a.headingFont : a.bodyFont))
      out.push({ section: 'fonts', text: `${label} şriftinin faylını yükləyin.` })
    if (!f.name.trim() || !f.license.trim())
      out.push({ section: 'fonts', text: `${label} şriftinin adını və lisenziyasını yazın.` })
  }
  if (!p.clearSpace.x.trim() || !p.clearSpace.printMm.trim() || !p.clearSpace.screenPx.trim())
    out.push({ section: 'space', text: 'Qoruyucu sahəni və minimum ölçüləri yazın.' })
  if (p.menu.items.filter((i) => i.name.trim() && i.price.trim()).length < 3)
    out.push({ section: 'menu', text: 'Menyu üçün ən azı 3 məhsulun adını və qiymətini yazın.' })
  const { images, icons, ai } = p.sources
  if (!images.name.trim() || !icons.name.trim() || !ai.tool.trim())
    out.push({ section: 'sources', text: 'Mənbələrdə şəkil, ikon və süni intellekt sətirlərini doldurun (yoxdursa, «yoxdur»).' })
  if (forEntry && !p.title.trim()) out.push({ section: 'send', text: 'İşin adını yazın.' })
  return out
}

/** The participation form's text answers, by the Bildirçin form's field keys. */
export function entryAnswers(p: Project): Record<string, string> {
  const keywords = p.keywords.map((k) => k.trim()).filter(Boolean)
  const name = brandNameOf(p)
  const idea = [
    // The competition names the brand; a participant who renames it says so where the jury reads first.
    name === BRAND_NAME ? '' : `Brendin adı: ${name}`,
    p.idea.trim(),
    keywords.length ? `Açar sözlər: ${keywords.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  const colors = p.colors
    .map((c) => normalizeHex(c.hex))
    .filter(Boolean)
    .join(', ')
  const fonts = [...new Set([p.fonts.heading.name.trim(), p.fonts.body.name.trim()].filter(Boolean))].join(', ')
  return { title: p.title.trim(), idea, colors, fonts }
}
