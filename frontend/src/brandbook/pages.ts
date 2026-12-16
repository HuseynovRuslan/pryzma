/**
 * Draws one brandbook page on a canvas, on a 1600 × 900 grid (16:9, the template's own proportion). The preview
 * and the PDF use the same code at different scales, so what the participant sees is what the jury gets.
 *
 * The brandbook speaks in the participant's own type: titles in their heading font, text in their body font.
 */
import {
  type Box,
  type Ctx,
  type Faces,
  type Pic,
  drawPic,
  paragraph,
  placeholder,
  roundRect,
  setText,
  text,
  tint,
  coverPic,
} from './canvas'
import {
  type MockupId,
  MOCKUPS,
  PAGE_COUNT,
  PAGE_TITLES,
  type Project,
  brandNameOf,
  colorAt,
  hexToCmyk,
  luminance,
  normalizeHex,
  readableOn,
} from './model'
import { MOCKUP_DRAW } from './mockups'

export const PAGE_W = 1600
export const PAGE_H = 900

export interface Scene {
  p: Project
  faces: Faces
  main: Pic | null
  icon: Pic | null
  /** The one-colour version's source: an uploaded one, else the main logo (tinted when drawn). */
  monoSource: Pic | null
  own: Partial<Record<MockupId, Pic>>
}

const INK = '#161616'
const GREY = '#6B6B6B'
const PANEL = '#F1F0EB'
const CONTENT: Box = { x: 80, y: 190, w: 1440, h: 570 }

const pad2 = (n: number) => String(n).padStart(2, '0')

/** The brand colour when it is dark enough to set small type in, otherwise ink. */
function accentInk(p: Project): string {
  const c = colorAt(p, 0)
  return luminance(c) > 0.45 ? INK : c
}

function label(ctx: Ctx, value: string, x: number, y: number, s: Scene, color = accentInk(s.p)) {
  text(ctx, value.toLocaleUpperCase('az'), x, y, { family: s.faces.body, size: 17, weight: 700, color, tracking: 2 })
}

function frame(ctx: Ctx, index: number, s: Scene) {
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  text(ctx, pad2(index + 1), 80, 96, { family: s.faces.heading, size: 24, weight: 800, color: accentInk(s.p) })
  text(ctx, PAGE_TITLES[index], 80, 152, { family: s.faces.heading, size: 50, weight: 800, color: INK }, 1440)
  text(ctx, `${brandNameOf(s.p)} — Brendbook`, 80, 856, { family: s.faces.body, size: 17, weight: 500, color: '#9A9A9A' }, 1200)
  text(ctx, `${pad2(index + 1)} / ${PAGE_COUNT}`, 1520, 856, {
    family: s.faces.body,
    size: 17,
    weight: 500,
    color: '#9A9A9A',
    align: 'right',
  })
}

// ---- 01 ----------------------------------------------------------------------------------------------------------

function cover(ctx: Ctx, s: Scene) {
  const bg = s.p.coverBackground < 0 ? '#FFFFFF' : colorAt(s.p, s.p.coverBackground)
  const fg = readableOn(bg)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  const logoY = s.p.showBrandName ? 380 : 420
  if (s.main) drawPic(ctx, s.main, PAGE_W / 2, logoY, 900, 420)
  else placeholder(ctx, { x: 550, y: logoY - 170, w: 500, h: 340 }, 'Loqo', s.faces, fg === '#FFFFFF' ? '#FFFFFFAA' : '#9A9A9A')
  if (s.p.showBrandName) {
    // A long name steps down in size rather than running off the page.
    const name = brandNameOf(s.p)
    const style = { family: s.faces.heading, size: 72, weight: 800, color: fg, align: 'center' as const }
    setText(ctx, style)
    const width = ctx.measureText(name).width
    const size = width > 1300 ? Math.max(36, Math.floor((72 * 1300) / width)) : 72
    text(ctx, name, PAGE_W / 2, 690, { ...style, size }, 1400)
  }
  text(ctx, 'BRENDBOOK', PAGE_W / 2, 822, {
    family: s.faces.heading,
    size: 26,
    weight: 700,
    color: fg,
    align: 'center',
    tracking: 12,
  })
}

// ---- 02 ----------------------------------------------------------------------------------------------------------

function idea(ctx: Ctx, s: Scene) {
  label(ctx, 'Brend ideyası', 80, 236, s)
  const body = s.p.idea.trim()
  paragraph(ctx, body || 'Brend nəyi ifadə edir, kimin üçündür, nə ilə fərqlənir?', { x: 80, y: 270, w: 860, h: 500 }, {
    family: s.faces.body,
    size: 34,
    minSize: 22,
    weight: 400,
    color: body ? INK : '#B0B0B0',
    lineHeight: 1.42,
  })
  label(ctx, 'Açar sözlər', 1040, 236, s)
  const words = s.p.keywords.map((k) => k.trim()).filter(Boolean)
  const list = words.length ? words : ['Açar söz 1', 'Açar söz 2', 'Açar söz 3']
  list.slice(0, 5).forEach((word, i) => {
    const y = 270 + i * 94
    const bg = words.length ? colorAt(s.p, i % Math.min(2, s.p.colors.length)) : '#F1F0EB'
    roundRect(ctx, 1040, y, 480, 72, 36)
    ctx.fillStyle = bg
    ctx.fill()
    if (luminance(bg) > 0.85) {
      ctx.strokeStyle = '#E0E0E0'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    text(ctx, word, 1076, y + 37, {
      family: s.faces.heading,
      size: 28,
      weight: 760,
      color: words.length ? readableOn(bg) : '#B0B0B0',
      baseline: 'middle',
    }, 410)
  })
}

// ---- 03 ----------------------------------------------------------------------------------------------------------

function mainLogo(ctx: Ctx, s: Scene) {
  roundRect(ctx, CONTENT.x, CONTENT.y, CONTENT.w, 540, 24)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#E4E4E4'
  ctx.lineWidth = 2
  ctx.stroke()
  if (s.main) drawPic(ctx, s.main, PAGE_W / 2, CONTENT.y + 270, 1000, 400)
  else placeholder(ctx, { x: 500, y: CONTENT.y + 110, w: 600, h: 320 }, 'Əsas loqo', s.faces)
  text(ctx, 'Ağ fonda, tam rəngli əsas variant', PAGE_W / 2, 790, {
    family: s.faces.body,
    size: 22,
    color: GREY,
    align: 'center',
  })
}

// ---- 04 ----------------------------------------------------------------------------------------------------------

function variants(ctx: Ctx, s: Scene) {
  const icon = s.icon ?? s.main
  // Left: the simple icon, as avatars of three sizes.
  text(ctx, 'Sadə ikon', 80, 236, { family: s.faces.heading, size: 32, weight: 800 })
  text(ctx, 'Sosial media avatarı üçün', 80, 272, { family: s.faces.body, size: 20, color: GREY })
  const circles: [number, number, number, string][] = [
    [290, 520, 170, '#FFFFFF'],
    [570, 450, 74, colorAt(s.p, 1)],
    [570, 640, 44, '#FFFFFF'],
  ]
  for (const [cx, cy, r, bg] of circles) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = '#E0E0E0'
    ctx.lineWidth = 2
    ctx.stroke()
    if (icon) {
      const pic = bg === '#FFFFFF' ? icon : s.icon ? icon : tint(icon, readableOn(bg))
      drawPic(ctx, pic, cx, cy, r * 1.3, r * 1.3)
    }
  }
  if (!icon) placeholder(ctx, { x: 160, y: 400, w: 260, h: 240 }, 'İkon', s.faces)

  // Right: the one-colour logo, dark on white and light on the brand colour.
  text(ctx, 'Birrəngli variant', 820, 236, { family: s.faces.heading, size: 32, weight: 800 })
  text(ctx, 'Qablaşdırmada ştamp və 1 rəngli çap üçün', 820, 272, { family: s.faces.body, size: 20, color: GREY })
  const tiles: [number, string][] = [
    [820, '#FFFFFF'],
    [1180, colorAt(s.p, 0)],
  ]
  for (const [x, bg] of tiles) {
    roundRect(ctx, x, 320, 340, 430, 20)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = '#E0E0E0'
    ctx.lineWidth = 2
    ctx.stroke()
    if (s.monoSource) drawPic(ctx, tint(s.monoSource, readableOn(bg) === '#FFFFFF' ? '#FFFFFF' : INK), x + 170, 535, 260, 260)
  }
}

// ---- 05 ----------------------------------------------------------------------------------------------------------

function clearSpace(ctx: Ctx, s: Scene) {
  const panel = { x: 80, y: 190, w: 900, h: 570 }
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 24)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#E4E4E4'
  ctx.lineWidth = 2
  ctx.stroke()
  const color = accentInk(s.p)
  if (s.main) {
    const at = drawPic(ctx, s.main, panel.x + panel.w / 2, panel.y + panel.h / 2, 480, 230)
    const X = Math.max(36, at.h * 0.32)
    ctx.save()
    ctx.setLineDash([10, 8])
    ctx.strokeStyle = color
    ctx.lineWidth = 2.5
    ctx.strokeRect(at.x - X, at.y - X, at.w + 2 * X, at.h + 2 * X)
    ctx.restore()
    ctx.strokeStyle = 'rgb(0 0 0 / 0.12)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(at.x, at.y, at.w, at.h)
    // The four X marks, each a square of the clear space's own size.
    const marks: [number, number][] = [
      [at.x + at.w / 2 - X / 2, at.y - X],
      [at.x + at.w / 2 - X / 2, at.y + at.h],
      [at.x - X, at.y + at.h / 2 - X / 2],
      [at.x + at.w, at.y + at.h / 2 - X / 2],
    ]
    for (const [mx, my] of marks) {
      ctx.fillStyle = `${normalizeHex(color) ?? INK}22`
      ctx.fillRect(mx, my, X, X)
      text(ctx, 'X', mx + X / 2, my + X / 2, {
        family: s.faces.heading,
        size: Math.min(28, X * 0.6),
        weight: 800,
        color,
        align: 'center',
        baseline: 'middle',
      })
    }
  } else placeholder(ctx, { x: panel.x + 200, y: panel.y + 140, w: 500, h: 290 }, 'Loqo və qoruyucu sahə', s.faces)

  const rows: [string, string][] = [
    ['Qoruyucu sahə', `X = ${s.p.clearSpace.x.trim() || '…'}`],
    ['Minimum ölçü: çap', `${s.p.clearSpace.printMm.trim() || '…'} mm`],
    ['Minimum ölçü: ekran', `${s.p.clearSpace.screenPx.trim() || '…'} px`],
  ]
  rows.forEach(([name, value], i) => {
    const y = 240 + i * 180
    label(ctx, name, 1040, y, s)
    paragraph(ctx, value, { x: 1040, y: y + 22, w: 480, h: 120 }, {
      family: s.faces.heading,
      size: 46,
      minSize: 26,
      weight: 800,
      lineHeight: 1.1,
    })
  })
}

// ---- 06 ----------------------------------------------------------------------------------------------------------

function colors(ctx: Ctx, s: Scene) {
  const list = s.p.colors
  const gap = 24
  const n = Math.max(list.length, 2)
  const w = (1440 - gap * (n - 1)) / n
  list.forEach((c, i) => {
    const x = 80 + i * (w + gap)
    const hex = normalizeHex(c.hex)
    roundRect(ctx, x, 190, w, 320, 20)
    ctx.fillStyle = hex ?? '#FFFFFF'
    ctx.fill()
    if (!hex || luminance(hex) > 0.85) {
      ctx.strokeStyle = '#E0E0E0'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    label(ctx, i < 2 ? 'Əsas rəng' : 'Köməkçi rəng', x, 552, s, GREY)
    paragraph(ctx, c.name.trim() || 'Rəngin adı', { x, y: 566, w, h: 40 }, {
      family: s.faces.heading,
      size: 28,
      minSize: 18,
      weight: 800,
      color: c.name.trim() ? INK : '#B0B0B0',
      maxLines: 1,
    })
    const small = { family: s.faces.body, size: 20, weight: 500, color: INK }
    text(ctx, `HEX  ${hex ?? '—'}`, x, 640, small, w)
    text(ctx, `CMYK  ${c.cmyk.trim() || (hex ? hexToCmyk(hex) : '—')}`, x, 672, small, w)
    paragraph(ctx, `Harada: ${c.usage.trim() || '…'}`, { x, y: 690, w, h: 80 }, {
      family: s.faces.body,
      size: 18,
      minSize: 14,
      color: GREY,
      lineHeight: 1.35,
    })
  })
}

// ---- 07 ----------------------------------------------------------------------------------------------------------

function fonts(ctx: Ctx, s: Scene) {
  const cols = [
    { x: 80, name: s.p.fonts.heading, family: s.faces.heading, weight: 800, title: 'Başlıq şrifti' },
    { x: 840, name: s.p.fonts.body, family: s.faces.body, weight: 400, title: 'Mətn şrifti' },
  ]
  for (const c of cols) {
    label(ctx, c.title, c.x, 226, s)
    text(ctx, c.name.name.trim() || 'Şriftin adı', c.x, 280, { family: c.family, size: 40, weight: c.weight }, 680)
    text(ctx, 'Aa', c.x - 6, 520, { family: c.family, size: 220, weight: c.weight, color: accentInk(s.p) })
    text(ctx, 'Əə Ğğ Iı İi Öö Üü Çç Şş', c.x, 604, { family: c.family, size: 36, weight: c.weight }, 680)
    text(ctx, '0123456789', c.x, 656, { family: c.family, size: 36, weight: c.weight }, 680)
    const license = [c.name.license.trim(), c.name.link.trim()].filter(Boolean).join(' · ')
    paragraph(ctx, `Mənbə və lisenziya: ${license || '…'}`, { x: c.x, y: 690, w: 680, h: 70 }, {
      family: s.faces.body,
      size: 18,
      minSize: 14,
      color: GREY,
      lineHeight: 1.35,
    })
  }
}

// ---- 08–17 -------------------------------------------------------------------------------------------------------

function product(ctx: Ctx, id: MockupId, s: Scene) {
  const settings = s.p.mockups[id]
  const panel = { ...CONTENT }
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 24)
  ctx.fillStyle = PANEL
  ctx.fill()
  ctx.save()
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 24)
  ctx.clip()
  const own = s.own[id] ?? null
  if (own && id !== 'post' && id !== 'story') coverPic(ctx, own, panel)
  else {
    const chosen = settings.logo === 'icon' ? (s.icon ?? s.main) : settings.logo === 'mono' ? s.monoSource : s.main
    MOCKUP_DRAW[id]({
      ctx,
      box: panel,
      p: s.p,
      settings,
      surface: colorAt(s.p, settings.surface),
      detail: colorAt(s.p, settings.detail),
      logoOn: (bg) => (chosen && settings.logo === 'mono' ? tint(chosen, readableOn(bg)) : chosen),
      icon: s.icon ?? s.main,
      own,
      faces: s.faces,
    })
  }
  ctx.restore()
  if (settings.note.trim())
    paragraph(ctx, settings.note.trim(), { x: 80, y: 778, w: 1440, h: 60 }, {
      family: s.faces.body,
      size: 22,
      minSize: 16,
      color: '#3A3A3A',
      lineHeight: 1.3,
      maxLines: 2,
    })
}

// ---- 18 ----------------------------------------------------------------------------------------------------------

function sources(ctx: Ctx, s: Scene) {
  const cols = [
    { x: 80, w: 290, title: 'Element' },
    { x: 400, w: 330, title: 'Adı' },
    { x: 760, w: 430, title: 'Mənbə (link)' },
    { x: 1220, w: 300, title: 'Lisenziya' },
  ]
  cols.forEach((c) => label(ctx, c.title, c.x, 226, s, GREY))
  const { heading, body } = s.p.fonts
  const { images, icons, ai } = s.p.sources
  const rows: [string, string, string, string][] = [
    ['Başlıq şrifti', heading.name, heading.link, heading.license],
    ['Mətn şrifti', body.name, body.link, body.license],
    ['Şəkillər', images.name, images.link, images.license],
    ['İkonlar', icons.name, icons.link, icons.license],
  ]
  const rowH = 104
  // An empty cell in a row that has a name is left out on purpose ("yoxdur"): a dash, not a gap to fill.
  const cell = (value: string, c: (typeof cols)[number], y: number, strong = false, blank = '…') =>
    paragraph(ctx, value.trim() || blank, { x: c.x, y: y + 26, w: c.w, h: rowH - 34 }, {
      family: strong ? s.faces.heading : s.faces.body,
      size: strong ? 22 : 20,
      minSize: 14,
      weight: strong ? 760 : 400,
      color: value.trim() ? INK : '#B0B0B0',
      lineHeight: 1.3,
    })
  const line = (y: number) => {
    ctx.fillStyle = '#E4E4E4'
    ctx.fillRect(80, y, 1440, 2)
  }
  rows.forEach((r, i) => {
    const y = 244 + i * rowH
    line(y)
    r.forEach((v, j) => cell(v, cols[j], y, j === 0, r[1].trim() ? '—' : '…'))
  })
  const y = 244 + rows.length * rowH
  line(y)
  cell('Süni intellekt alətləri', cols[0], y, true)
  cell(ai.tool, cols[1], y)
  cell(ai.purpose ? `Nə üçün istifadə olunub: ${ai.purpose}` : '', { x: 760, w: 760, title: '' }, y, false, ai.tool.trim() ? '—' : '…')
  line(y + rowH)
}

/** Draws page `index` (0-based) on a context already scaled to the 1600 × 900 grid. */
export function drawPage(ctx: Ctx, index: number, s: Scene) {
  ctx.save()
  if (index === 0) cover(ctx, s)
  else {
    frame(ctx, index, s)
    if (index === 1) idea(ctx, s)
    else if (index === 2) mainLogo(ctx, s)
    else if (index === 3) variants(ctx, s)
    else if (index === 4) clearSpace(ctx, s)
    else if (index === 5) colors(ctx, s)
    else if (index === 6) fonts(ctx, s)
    else if (index >= 7 && index < 7 + MOCKUPS.length) product(ctx, MOCKUPS[index - 7], s)
    else sources(ctx, s)
  }
  ctx.restore()
}

/** Renders a page onto a canvas of the given width (height follows 16:9). */
export function renderPage(canvas: HTMLCanvasElement, index: number, s: Scene, width: number): boolean {
  const height = Math.round((width * PAGE_H) / PAGE_W)
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  ctx.setTransform(width / PAGE_W, 0, 0, height / PAGE_H, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  drawPage(ctx, index, s)
  return true
}
