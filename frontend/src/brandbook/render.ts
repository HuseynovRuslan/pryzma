/**
 * Turns the participant's files into things a canvas can draw (pictures, font faces), and the finished brandbook
 * into the three files the participation form asks for: the PDF, the logo PNG and the cover picture.
 */
import type { Faces, Pic } from './canvas'
import type { Assets, FontChoice, MockupId, Project } from './model'
import { MOCKUPS, PAGE_COUNT, brandNameOf } from './model'
import { buildPdf, type PdfPage } from './pdf'
import { type Scene, renderPage } from './pages'

/** The longest side an SVG logo is drawn at: also the width of the logo PNG handed to the form (it asks ≥ 2000 px). */
const SVG_RASTER = 2400

const isSvg = (blob: Blob) => blob.type === 'image/svg+xml' || (blob instanceof File && /\.svg$/i.test(blob.name))

/** The drawing size an SVG asks for, from width/height or its viewBox; square when it says neither. */
function svgAspect(source: string): number {
  const tag = source.match(/<svg\b[^>]*>/i)?.[0] ?? ''
  const attr = (name: string) => tag.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1]
  const box = attr('viewBox')
    ?.split(/[\s,]+/)
    .map(Number)
  if (box && box.length === 4 && box[2] > 0 && box[3] > 0) return box[2] / box[3]
  const w = parseFloat(attr('width') ?? '')
  const h = parseFloat(attr('height') ?? '')
  return w > 0 && h > 0 ? w / h : 1
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Şəkil açılmadı.'))
    img.src = url
  })
}

/** Decodes an uploaded picture. SVGs are drawn once, large, so they stay sharp at any later scale. */
export async function decodePic(blob: Blob): Promise<Pic> {
  if (isSvg(blob)) {
    const source = await blob.text()
    const aspect = svgAspect(source)
    const width = aspect >= 1 ? SVG_RASTER : Math.round(SVG_RASTER * aspect)
    const height = aspect >= 1 ? Math.round(SVG_RASTER / aspect) : SVG_RASTER
    // Give the SVG an explicit size, or browsers draw it at 300 × 150.
    const sized = source.replace(/<svg\b([^>]*)>/i, (_, attrs: string) => {
      const rest = attrs.replace(/\s(width|height)\s*=\s*["'][^"']*["']/gi, '')
      return `<svg${rest} width="${width}" height="${height}">`
    })
    const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }))
    try {
      const img = await loadImage(url)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')?.drawImage(img, 0, 0, width, height)
      return { source: canvas, width, height }
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)
      return { source: bitmap, width: bitmap.width, height: bitmap.height }
    } catch {
      // Fall through: some browsers decode more formats through <img> than createImageBitmap.
    }
  }
  const url = URL.createObjectURL(blob)
  try {
    const img = await loadImage(url)
    await img.decode().catch(() => undefined)
    return { source: img, width: img.naturalWidth || 1000, height: img.naturalHeight || 1000 }
  } finally {
    URL.revokeObjectURL(url)
  }
}

// ---- Fonts -------------------------------------------------------------------------------------------------------

const BUILT_IN: Record<'archivo' | 'schibsted', string> = {
  archivo: '"Archivo Variable", "Archivo", sans-serif',
  schibsted: '"Schibsted Grotesk Variable", "Schibsted Grotesk", sans-serif',
}

const loadedFaces = new WeakMap<Blob, string>()
let faceCounter = 0

/** Registers an uploaded font file under a private family name and returns the canvas font-family for it. */
async function uploadedFamily(blob: Blob): Promise<string | null> {
  const known = loadedFaces.get(blob)
  if (known) return known
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return null
  try {
    const family = `bb-font-${++faceCounter}`
    const face = new FontFace(family, await blob.arrayBuffer())
    await face.load()
    document.fonts.add(face)
    const css = `"${family}", sans-serif`
    loadedFaces.set(blob, css)
    return css
  } catch {
    return null
  }
}

/** True when the uploaded file is a font the browser can read. */
export async function isReadableFont(blob: Blob): Promise<boolean> {
  return (await uploadedFamily(blob)) !== null
}

async function family(choice: FontChoice, file: Blob | undefined, fallback: 'archivo' | 'schibsted'): Promise<string> {
  if (choice.source === 'upload') return (file && (await uploadedFamily(file))) ?? BUILT_IN[fallback]
  return BUILT_IN[choice.source]
}

/** Resolves both faces and waits until the browser has them, Azerbaijani letters included. */
export async function resolveFaces(p: Project, a: Assets): Promise<Faces> {
  const faces = {
    heading: await family(p.fonts.heading, a.headingFont, 'archivo'),
    body: await family(p.fonts.body, a.bodyFont, 'schibsted'),
  }
  if (typeof document !== 'undefined' && document.fonts?.load) {
    const sample = 'Aa Əə Ğğ Iı İi Öö Üü Çç Şş 0123456789 ₼'
    await Promise.all(
      [`800 40px ${faces.heading}`, `400 40px ${faces.body}`, `700 40px ${faces.body}`].map((f) =>
        document.fonts.load(f, sample).catch(() => []),
      ),
    )
  }
  return faces
}

// ---- Scene ---------------------------------------------------------------------------------------------------------

export interface Decoded {
  main: Pic | null
  icon: Pic | null
  mono: Pic | null
  own: Partial<Record<MockupId, Pic>>
  /** The main logo's big colours (HEX), to warn when a surface would swallow it. */
  mainTones: string[]
}

/**
 * The colours that cover a large part of a picture's visible pixels (at least `share` of them each): for a logo,
 * its main colours, without the thin details. Empty when the browser cannot tell.
 */
export function tonesOf(pic: Pic, share = 0.25): string[] {
  try {
    const size = 48
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return []
    ctx.drawImage(pic.source, 0, 0, size, size)
    const data = ctx.getImageData(0, 0, size, size).data
    // Pixels grouped by colour, 16 steps a channel, summing the real values to average each group.
    const groups = new Map<number, [number, number, number, number]>()
    let visible = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue
      visible++
      const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)
      const g = groups.get(key) ?? [0, 0, 0, 0]
      g[0] += data[i]
      g[1] += data[i + 1]
      g[2] += data[i + 2]
      g[3]++
      groups.set(key, g)
    }
    const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0')
    return [...groups.values()]
      .filter((g) => g[3] >= visible * share)
      .map((g) => `#${hex(g[0] / g[3])}${hex(g[1] / g[3])}${hex(g[2] / g[3])}`.toUpperCase())
  } catch {
    return []
  }
}

export function buildScene(p: Project, faces: Faces, d: Decoded): Scene {
  return { p, faces, main: d.main, icon: d.icon, monoSource: d.mono ?? d.main, own: d.own }
}

export async function decodeAssets(a: Assets): Promise<Decoded> {
  const safe = (blob?: Blob) => (blob ? decodePic(blob).catch(() => null) : Promise.resolve(null))
  const [main, icon, mono, ...own] = await Promise.all([
    safe(a.main),
    safe(a.icon),
    safe(a.mono),
    ...MOCKUPS.map((id) => safe(a.own[id])),
  ])
  return {
    main,
    icon,
    mono,
    own: Object.fromEntries(MOCKUPS.map((id, i) => [id, own[i]]).filter(([, pic]) => pic)) as Decoded['own'],
    mainTones: main ? tonesOf(main) : [],
  }
}

// ---- Export --------------------------------------------------------------------------------------------------------

/** The form takes the brandbook up to 10 MB; stay clear of it. */
const PDF_BUDGET = 9.2 * 1024 * 1024
/** 16:9 at 960 × 540 pt: the PowerPoint template's own page size. */
const PAGE_PT = { widthPt: 960, heightPt: 540 }

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Şəkil yaradılmadı.'))), type, quality),
  )
}

/**
 * Draws all 18 pages and packs them into a PDF. Starts sharp (1920 px, high quality) and, only if the file would
 * not fit the form's limit, tries again smaller.
 */
export async function exportPdf(scene: Scene, onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const tries = [
    { width: 1920, quality: 0.9 },
    { width: 1920, quality: 0.78 },
    { width: 1600, quality: 0.72 },
  ]
  const canvas = document.createElement('canvas')
  let pdf: Blob | null = null
  for (const [t, { width, quality }] of tries.entries()) {
    const pages: PdfPage[] = []
    for (let i = 0; i < PAGE_COUNT; i++) {
      if (!renderPage(canvas, i, scene, width)) throw new Error('Brauzer şəkil çəkə bilmir.')
      const jpeg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg', quality)).arrayBuffer())
      pages.push({ jpeg, widthPx: canvas.width, heightPx: canvas.height })
      onProgress?.(t * PAGE_COUNT + i + 1, PAGE_COUNT * (t + 1))
      await tick()
    }
    pdf = buildPdf(pages, { ...PAGE_PT, title: `${brandNameOf(scene.p)} — brendbook` })
    if (pdf.size <= PDF_BUDGET) break
  }
  return pdf as Blob
}

/** Page 1 as a picture: what the form calls «Üz qabığı». */
export async function exportCover(scene: Scene): Promise<Blob> {
  const canvas = document.createElement('canvas')
  if (!renderPage(canvas, 0, scene, 1920)) throw new Error('Brauzer şəkil çəkə bilmir.')
  return toBlob(canvas, 'image/jpeg', 0.92)
}

/** The logo as the form wants it: a PNG. An uploaded PNG goes as it is; an SVG is drawn 2400 px wide. */
export async function exportLogo(main: Blob, pic: Pic): Promise<Blob> {
  if (main.type === 'image/png') return main
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(pic.width)
  canvas.height = Math.round(pic.height)
  canvas.getContext('2d')?.drawImage(pic.source, 0, 0)
  return toBlob(canvas, 'image/png')
}
