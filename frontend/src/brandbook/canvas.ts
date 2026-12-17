/** Small drawing helpers shared by the brandbook pages and product mockups. */
import { hexToRgb } from './model'

/** A picture ready to draw: an image or canvas, with its own size known (SVGs without one get a square). */
export interface Pic {
  source: CanvasImageSource
  width: number
  height: number
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface Faces {
  /** CSS font-family lists, as canvas `font` takes them. */
  heading: string
  body: string
}

export type Ctx = CanvasRenderingContext2D

/** The largest size the picture can take inside maxW × maxH without changing its proportions. */
export function fit(pic: Pic, maxW: number, maxH: number): { w: number; h: number } {
  const k = Math.min(maxW / pic.width, maxH / pic.height)
  return { w: pic.width * k, h: pic.height * k }
}

/** Draws the picture centred on (cx, cy), as large as fits in maxW × maxH. Returns where it landed. */
export function drawPic(ctx: Ctx, pic: Pic, cx: number, cy: number, maxW: number, maxH: number): Box {
  const { w, h } = fit(pic, maxW, maxH)
  const box = { x: cx - w / 2, y: cy - h / 2, w, h }
  ctx.drawImage(pic.source, box.x, box.y, w, h)
  return box
}

/** Fills the box with the picture, cropping what overflows (CSS object-fit: cover). */
export function coverPic(ctx: Ctx, pic: Pic, box: Box) {
  const k = Math.max(box.w / pic.width, box.h / pic.height)
  const sw = box.w / k
  const sh = box.h / k
  ctx.drawImage(pic.source, (pic.width - sw) / 2, (pic.height - sh) / 2, sw, sh, box.x, box.y, box.w, box.h)
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export function poly(ctx: Ctx, points: [number, number][]) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
}

export function fillPoly(ctx: Ctx, points: [number, number][], fill: string) {
  poly(ctx, points)
  ctx.fillStyle = fill
  ctx.fill()
}

/** Mixes a colour toward white (amount > 0) or black (amount < 0). */
export function shade(hex: string, amount: number): string {
  const target = amount > 0 ? 255 : 0
  const k = Math.min(1, Math.abs(amount))
  const hex2 = (v: number) => Math.round(v + (target - v) * k).toString(16).padStart(2, '0')
  return `#${hexToRgb(hex).map(hex2).join('')}`.toUpperCase()
}

export function alpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgb(${r} ${g} ${b} / ${a})`
}

/** A soft oval shadow on the floor under an object. */
export function floorShadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, strength = 0.22) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  g.addColorStop(0, `rgb(0 0 0 / ${strength})`)
  g.addColorStop(1, 'rgb(0 0 0 / 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

// ---- Text --------------------------------------------------------------------------------------------------------

export interface TextStyle {
  family: string
  size: number
  weight?: number
  color?: string
  align?: CanvasTextAlign
  baseline?: CanvasTextBaseline
  /** In pixels; ignored by browsers without canvas letter-spacing. */
  tracking?: number
}

export function setText(ctx: Ctx, s: TextStyle) {
  ctx.font = `${s.weight ?? 400} ${s.size}px ${s.family}`
  ctx.fillStyle = s.color ?? '#161616'
  ctx.textAlign = s.align ?? 'left'
  ctx.textBaseline = s.baseline ?? 'alphabetic'
  if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${s.tracking ?? 0}px`
}

export function text(ctx: Ctx, value: string, x: number, y: number, s: TextStyle, maxWidth?: number) {
  setText(ctx, s)
  ctx.fillText(value, x, y, maxWidth)
}

/** Breaks text into lines no wider than maxWidth, keeping the writer's own line breaks. */
export function wrap(ctx: Ctx, value: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const para of value.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line)
        line = word
      } else line = next
    }
    lines.push(line)
  }
  return lines
}

/**
 * Writes a paragraph inside a box, shrinking the type step by step until it fits; past the smallest size, the
 * overflow is cut with an ellipsis. Returns the y under the last line.
 */
export function paragraph(
  ctx: Ctx,
  value: string,
  box: Box,
  s: TextStyle & { lineHeight?: number; minSize?: number; maxLines?: number },
): number {
  const lh = s.lineHeight ?? 1.4
  let size = s.size
  let lines: string[] = []
  for (;;) {
    setText(ctx, { ...s, size, baseline: 'top' })
    lines = wrap(ctx, value, box.w)
    const fits = lines.length * size * lh <= box.h && (!s.maxLines || lines.length <= s.maxLines)
    if (fits || size <= (s.minSize ?? s.size)) break
    size -= 2
  }
  const room = Math.max(1, Math.min(s.maxLines ?? Infinity, Math.floor(box.h / (size * lh))))
  if (lines.length > room) {
    lines = lines.slice(0, room)
    let last = lines[room - 1]
    while (last && ctx.measureText(`${last}…`).width > box.w) last = last.slice(0, -1)
    lines[room - 1] = `${last.trimEnd()}…`
  }
  const x = s.align === 'center' ? box.x + box.w / 2 : s.align === 'right' ? box.x + box.w : box.x
  lines.forEach((line, i) => ctx.fillText(line, x, box.y + i * size * lh))
  return box.y + lines.length * size * lh
}

// ---- Pictures ----------------------------------------------------------------------------------------------------

const tints = new WeakMap<CanvasImageSource, Map<string, Pic>>()

/** The picture's shape in one flat colour — the one-colour logo, made from any logo with a transparent ground. */
export function tint(pic: Pic, color: string): Pic {
  let byColor = tints.get(pic.source)
  if (!byColor) tints.set(pic.source, (byColor = new Map()))
  const hit = byColor.get(color)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(pic.width))
  canvas.height = Math.max(1, Math.round(pic.height))
  const c = canvas.getContext('2d')
  if (!c) return pic
  c.drawImage(pic.source, 0, 0, canvas.width, canvas.height)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = color
  c.fillRect(0, 0, canvas.width, canvas.height)
  const out = { source: canvas, width: canvas.width, height: canvas.height }
  byColor.set(color, out)
  return out
}

/** Draws a picture onto a flat face seen at an angle: ex and ey are the face's edges from its top-left corner. */
export function picOnFace(
  ctx: Ctx,
  pic: Pic,
  origin: [number, number],
  ex: [number, number],
  ey: [number, number],
  { margin = 0.14, scale = 1 }: { margin?: number; scale?: number } = {},
) {
  const fw = Math.hypot(...ex)
  const fh = Math.hypot(...ey)
  const { w, h } = fit(pic, fw * (1 - margin * 2) * scale, fh * (1 - margin * 2) * scale)
  ctx.save()
  ctx.transform(ex[0] / fw, ex[1] / fw, ey[0] / fh, ey[1] / fh, origin[0], origin[1])
  ctx.drawImage(pic.source, (fw - w) / 2, (fh - h) / 2, w, h)
  ctx.restore()
}

/**
 * Prints a picture on a face given as an origin and two edge vectors (a parallelogram, as picOnFace): the picture
 * fills the whole face like CSS cover and whatever overflows is cut off at the face's edges.
 *
 * A face seen at an angle looks shallower than it is. Given its true width : height (aspect), the picture is fitted
 * to those proportions and then squashed with the face, as print on it would be, instead of cropped to a thin strip.
 */
export function coverOnFace(
  ctx: Ctx,
  pic: Pic,
  origin: [number, number],
  ex: [number, number],
  ey: [number, number],
  aspect?: number,
) {
  const fw = Math.hypot(...ex)
  const fh = Math.hypot(...ey)
  const th = aspect ? fw / aspect : fh
  ctx.save()
  ctx.transform(ex[0] / fw, ex[1] / fw, ey[0] / fh, ey[1] / fh, origin[0], origin[1])
  ctx.scale(1, fh / th)
  ctx.beginPath()
  ctx.rect(0, 0, fw, th)
  ctx.clip()
  coverPic(ctx, pic, { x: 0, y: 0, w: fw, h: th })
  ctx.restore()
}

/** Prints a picture inside the path the caller has just built (a cup, a bag's front): cover-fitted to box, cut to the path. */
export function printInPath(ctx: Ctx, pic: Pic, box: Box) {
  ctx.save()
  ctx.clip()
  coverPic(ctx, pic, box)
  ctx.restore()
}

/** A dashed placeholder where a picture is still missing. */
export function placeholder(ctx: Ctx, box: Box, label: string, faces: Faces, color = '#9a9a9a') {
  ctx.save()
  ctx.setLineDash([12, 10])
  ctx.lineWidth = 3
  ctx.strokeStyle = color
  roundRect(ctx, box.x, box.y, box.w, box.h, 18)
  ctx.stroke()
  ctx.restore()
  text(ctx, label, box.x + box.w / 2, box.y + box.h / 2, {
    family: faces.body,
    size: Math.max(16, Math.min(28, box.h / 5)),
    weight: 600,
    color,
    align: 'center',
    baseline: 'middle',
  })
}
