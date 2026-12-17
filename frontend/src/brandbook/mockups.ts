/**
 * The ten product pages (8–17): flat drawings of the things a fast-food brand lives on, painted in the
 * participant's colours with their logo placed where the template asks for it. Every drawing fits the grey panel
 * it is given, so the layout of the page never depends on the product.
 *
 * A participant's own design (MockupInput.own) does not replace the drawing: it is printed on the product's main
 * surface — the box's lid, the cups, the bag's front… — cut to that surface's shape, and the logo stays wherever
 * the design does not go.
 */
import {
  type Box,
  type Ctx,
  type Faces,
  type Pic,
  coverOnFace,
  coverPic,
  drawPic,
  fillPoly,
  floorShadow,
  paragraph,
  picOnFace,
  poly,
  printInPath,
  roundRect,
  setText,
  shade,
  text,
} from './canvas'
import { type MockupId, type MockupSettings, type Project, handleOf, readableOn } from './model'

export interface MockupInput {
  ctx: Ctx
  box: Box
  p: Project
  settings: MockupSettings
  surface: string
  detail: string
  /** The chosen logo variant as it should sit on a surface of the given colour (one-colour logos are tinted). */
  logoOn: (surfaceHex: string) => Pic | null
  /** The simple icon (or the main logo) for round avatars. */
  icon: Pic | null
  /** The participant's own design: printed on the main surface, or the whole Instagram post / story. */
  own: Pic | null
  faces: Faces
}

type Draw = (m: MockupInput) => void


// ---- 08 Burger box -------------------------------------------------------------------------------------------------

const box: Draw = ({ ctx, box: b, surface, logoOn, settings, own }) => {
  const W = 560
  const lidH = 110
  const baseH = 130
  const d: [number, number] = [150, -118]
  const left = b.x + b.w / 2 - (W + d[0]) / 2
  const bottom = b.y + b.h - 70
  const top = bottom - lidH - baseH

  floorShadow(ctx, left + W / 2 + d[0] / 2, bottom + 6, W * 0.72, 46)
  // Right side, top, then front: back to front.
  fillPoly(
    ctx,
    [
      [left + W, top],
      [left + W + d[0], top + d[1]],
      [left + W + d[0], bottom + d[1]],
      [left + W, bottom],
    ],
    shade(surface, -0.22),
  )
  fillPoly(
    ctx,
    [
      [left, top],
      [left + W, top],
      [left + W + d[0], top + d[1]],
      [left + d[0], top + d[1]],
    ],
    shade(surface, 0.1),
  )
  ctx.fillStyle = surface
  ctx.fillRect(left, top, W, lidH + baseH)
  // The seam between lid and base, and the little locking tab.
  ctx.fillStyle = shade(surface, -0.28)
  ctx.fillRect(left, top + lidH - 2, W, 5)
  ctx.fillStyle = shade(surface, -0.12)
  roundRect(ctx, left + W / 2 - 46, top + lidH - 2, 92, 26, 8)
  ctx.fill()

  if (own) {
    // A burger box's lid is about 4 : 3 from above; seen at this angle it is foreshortened.
    coverOnFace(ctx, own, [left + d[0], top + d[1]], [W, 0], [-d[0], -d[1]], 4 / 3)
    return
  }
  const logo = logoOn(shade(surface, 0.1))
  if (logo)
    picOnFace(ctx, logo, [left + d[0], top + d[1]], [W, 0], [-d[0], -d[1]], { margin: 0.12, scale: settings.scale })
}

// ---- 09 Wrapping paper and fries box -----------------------------------------------------------------------------

const wrap: Draw = ({ ctx, box: b, surface, detail, logoOn, settings, own }) => {
  // The sheet, turned a little, with the logo repeated as a pattern.
  const cx = b.x + b.w * 0.32
  const cy = b.y + b.h * 0.5
  const S = 400
  floorShadow(ctx, cx + 20, cy + S * 0.42, S * 0.62, 40, 0.16)
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.16)
  ctx.fillStyle = surface
  ctx.fillRect(-S / 2, -S / 2, S, S)
  ctx.save()
  ctx.beginPath()
  ctx.rect(-S / 2, -S / 2, S, S)
  ctx.clip()
  const mark = logoOn(surface)
  if (own) coverPic(ctx, own, { x: -S / 2, y: -S / 2, w: S, h: S })
  else if (mark) {
    const step = 108 * settings.scale
    for (let row = -3; row <= 3; row++)
      for (let col = -3; col <= 3; col++)
        drawPic(ctx, mark, col * step + (row % 2 ? step / 2 : 0), row * step * 0.86, step * 0.56, step * 0.46)
  }
  ctx.restore()
  // A folded corner.
  fillPoly(
    ctx,
    [
      [S / 2 - 90, S / 2],
      [S / 2, S / 2 - 90],
      [S / 2, S / 2],
    ],
    '#F1F0EB',
  )
  fillPoly(
    ctx,
    [
      [S / 2 - 90, S / 2],
      [S / 2, S / 2 - 90],
      [S / 2 - 70, S / 2 - 70],
    ],
    shade(surface, -0.18),
  )
  ctx.restore()

  // The fries box: wider at the mouth, a dip cut in its front, fries standing out of it.
  const fx = b.x + b.w * 0.74
  const bottom = b.y + b.h - 60
  const topW = 320
  const botW = 240
  const H = 300
  const top = bottom - H
  floorShadow(ctx, fx, bottom + 4, botW * 0.8, 30)
  const fries = ['#F2C14E', '#E9B23C', '#F6CD63']
  for (let i = 0; i < 11; i++) {
    const t = i / 10
    const x = fx - topW * 0.42 + t * topW * 0.84
    const lift = 70 + ((i * 37) % 60)
    ctx.save()
    ctx.translate(x, top + 30)
    ctx.rotate((t - 0.5) * 0.38)
    ctx.fillStyle = fries[i % 3]
    roundRect(ctx, -13, -lift, 26, lift + 60, 5)
    ctx.fill()
    ctx.restore()
  }
  ctx.beginPath()
  ctx.moveTo(fx - topW / 2, top)
  ctx.quadraticCurveTo(fx, top + 70, fx + topW / 2, top)
  ctx.lineTo(fx + botW / 2, bottom)
  ctx.lineTo(fx - botW / 2, bottom)
  ctx.closePath()
  ctx.fillStyle = detail
  ctx.fill()
  ctx.fillStyle = shade(detail, -0.12)
  ctx.fillRect(fx - botW / 2, bottom - 16, botW, 16)
  const front = logoOn(detail)
  if (front) drawPic(ctx, front, fx, top + H * 0.6, botW * 0.72 * settings.scale, H * 0.36 * settings.scale)
}

// ---- 10 Cup --------------------------------------------------------------------------------------------------------

function oneCup(ctx: Ctx, cx: number, bottom: number, topW: number, botW: number, H: number, m: MockupInput) {
  const top = bottom - H
  floorShadow(ctx, cx, bottom + 4, botW * 0.75, 22)
  const body = () => {
    ctx.beginPath()
    ctx.moveTo(cx - topW / 2, top)
    ctx.lineTo(cx + topW / 2, top)
    ctx.lineTo(cx + botW / 2, bottom - 8)
    ctx.quadraticCurveTo(cx, bottom + 10, cx - botW / 2, bottom - 8)
    ctx.closePath()
  }
  body()
  const g = ctx.createLinearGradient(cx - topW / 2, 0, cx + topW / 2, 0)
  g.addColorStop(0, shade(m.surface, -0.16))
  g.addColorStop(0.35, m.surface)
  g.addColorStop(0.55, shade(m.surface, 0.06))
  g.addColorStop(1, shade(m.surface, -0.24))
  ctx.fillStyle = g
  ctx.fill()
  if (m.own) {
    body()
    printInPath(ctx, m.own, { x: cx - topW / 2, y: top, w: topW, h: H })
    // The cup's roundness over the print: darker at both edges, a soft highlight left of centre.
    const light = ctx.createLinearGradient(cx - topW / 2, 0, cx + topW / 2, 0)
    light.addColorStop(0, 'rgb(0 0 0 / 0.22)')
    light.addColorStop(0.3, 'rgb(0 0 0 / 0)')
    light.addColorStop(0.45, 'rgb(255 255 255 / 0.12)')
    light.addColorStop(0.65, 'rgb(0 0 0 / 0)')
    light.addColorStop(1, 'rgb(0 0 0 / 0.28)')
    body()
    ctx.fillStyle = light
    ctx.fill()
  } else {
    const logo = m.logoOn(m.surface)
    if (logo) drawPic(ctx, logo, cx, top + H * 0.47, botW * 0.82 * m.settings.scale, H * 0.34 * m.settings.scale)
  }
  // The lid: a rim a little wider than the cup, and a low dome on it.
  ctx.fillStyle = shade(m.detail, 0.06)
  ctx.beginPath()
  ctx.ellipse(cx, top - 26, topW / 2 - 10, 30, 0, Math.PI, 0)
  ctx.fill()
  ctx.fillStyle = m.detail
  roundRect(ctx, cx - topW / 2 - 12, top - 28, topW + 24, 32, 12)
  ctx.fill()
  ctx.fillStyle = shade(m.detail, -0.14)
  ctx.fillRect(cx - topW / 2 - 6, top, topW + 12, 4)
}

const cup: Draw = (m) => {
  const bottom = m.box.y + m.box.h - 56
  const cx = m.box.x + m.box.w / 2
  oneCup(m.ctx, cx - 150, bottom, 250, 186, 400, m)
  oneCup(m.ctx, cx + 170, bottom, 196, 150, 300, m)
}

// ---- 11 Paper bag --------------------------------------------------------------------------------------------------

const bag: Draw = ({ ctx, box: b, surface, logoOn, settings, own }) => {
  const W = 400
  const H = 430
  const gusset = 96
  const left = b.x + b.w / 2 - (W + gusset) / 2
  const bottom = b.y + b.h - 50
  const top = bottom - H
  floorShadow(ctx, left + (W + gusset) / 2, bottom + 4, (W + gusset) * 0.62, 34)
  // Handles behind the front edge.
  ctx.strokeStyle = shade(surface, -0.38)
  ctx.lineWidth = 12
  ctx.lineCap = 'round'
  for (const hx of [left + W * 0.3, left + W * 0.7]) {
    ctx.beginPath()
    ctx.ellipse(hx, top + 6, 52, 92, 0, Math.PI, 0)
    ctx.stroke()
  }
  // The side gusset, folded in the middle.
  fillPoly(
    ctx,
    [
      [left + W, top],
      [left + W + gusset / 2, top + 22],
      [left + W + gusset / 2, bottom],
      [left + W, bottom],
    ],
    shade(surface, -0.14),
  )
  fillPoly(
    ctx,
    [
      [left + W + gusset / 2, top + 22],
      [left + W + gusset, top],
      [left + W + gusset, bottom],
      [left + W + gusset / 2, bottom],
    ],
    shade(surface, -0.24),
  )
  // Front with a serrated top edge.
  ctx.beginPath()
  ctx.moveTo(left, bottom)
  ctx.lineTo(left, top)
  for (let x = left; x < left + W; x += 20) {
    ctx.lineTo(x + 10, top + 7)
    ctx.lineTo(Math.min(x + 20, left + W), top)
  }
  ctx.lineTo(left + W, bottom)
  ctx.closePath()
  ctx.fillStyle = surface
  ctx.fill()
  if (own) printInPath(ctx, own, { x: left, y: top, w: W, h: H })
  // The folded bottom: a darker band, see-through over a printed front.
  ctx.fillStyle = own ? 'rgb(0 0 0 / 0.08)' : shade(surface, -0.08)
  ctx.fillRect(left, bottom - 26, W, 26)
  if (own) return
  const logo = logoOn(surface)
  if (logo) drawPic(ctx, logo, left + W / 2, top + H * 0.46, W * 0.66 * settings.scale, H * 0.4 * settings.scale)
}

// ---- 12 Uniform ----------------------------------------------------------------------------------------------------

const uniform: Draw = ({ ctx, box: b, surface, detail, logoOn, settings, own }) => {
  const s = settings.scale
  // T-shirt.
  const tx = b.x + b.w * 0.25
  const ty = b.y + 50
  const tw = 440
  const th = 450
  floorShadow(ctx, tx, ty + th + 14, tw * 0.5, 22, 0.14)
  ctx.beginPath()
  ctx.moveTo(tx - 70, ty)
  ctx.quadraticCurveTo(tx, ty + 56, tx + 70, ty)
  ctx.lineTo(tx + tw * 0.36, ty + 26)
  ctx.lineTo(tx + tw / 2, ty + 150)
  ctx.lineTo(tx + tw * 0.33, ty + 186)
  ctx.lineTo(tx + tw * 0.3, ty + th)
  ctx.lineTo(tx - tw * 0.3, ty + th)
  ctx.lineTo(tx - tw * 0.33, ty + 186)
  ctx.lineTo(tx - tw / 2, ty + 150)
  ctx.lineTo(tx - tw * 0.36, ty + 26)
  ctx.closePath()
  ctx.fillStyle = surface
  ctx.fill()
  if (own) {
    // A print on the front, whole (not cropped) and centred, as a shirt print is.
    ctx.save()
    ctx.clip()
    drawPic(ctx, own, tx, ty + 112 + th * 0.27, tw * 0.46, th * 0.5)
    ctx.restore()
  }
  ctx.strokeStyle = shade(surface, -0.2)
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(tx - 70, ty + 2)
  ctx.quadraticCurveTo(tx, ty + 58, tx + 70, ty + 2)
  ctx.stroke()
  const chest = own ? null : logoOn(surface)
  if (chest) drawPic(ctx, chest, tx + tw * 0.14, ty + 140, 110 * s, 74 * s)

  // Cap, seen from the front.
  const cx = b.x + b.w * 0.62
  const cy = b.y + 250
  ctx.fillStyle = surface
  ctx.beginPath()
  ctx.ellipse(cx, cy, 150, 150, 0, Math.PI, 0)
  ctx.fill()
  ctx.fillStyle = shade(surface, -0.16)
  ctx.beginPath()
  ctx.ellipse(cx, cy + 6, 172, 34, 0, 0, Math.PI)
  ctx.fill()
  ctx.fillStyle = shade(surface, -0.1)
  ctx.beginPath()
  ctx.arc(cx, cy - 150, 12, 0, Math.PI * 2)
  ctx.fill()
  const capLogo = logoOn(surface)
  if (capLogo) drawPic(ctx, capLogo, cx, cy - 66, 170 * s, 86 * s)

  // Apron in the second colour.
  const ax = b.x + b.w * 0.86
  const ay = b.y + 96
  ctx.strokeStyle = shade(detail, -0.3)
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.ellipse(ax, ay, 66, 62, 0, Math.PI, 0)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(ax - 140, ay + 170)
  ctx.lineTo(ax - 200, ay + 196)
  ctx.moveTo(ax + 140, ay + 170)
  ctx.lineTo(ax + 200, ay + 196)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(ax - 70, ay)
  ctx.lineTo(ax + 70, ay)
  ctx.lineTo(ax + 78, ay + 150)
  ctx.quadraticCurveTo(ax + 140, ay + 158, ax + 140, ay + 190)
  ctx.lineTo(ax + 130, ay + 436)
  ctx.lineTo(ax - 130, ay + 436)
  ctx.lineTo(ax - 140, ay + 190)
  ctx.quadraticCurveTo(ax - 140, ay + 158, ax - 78, ay + 150)
  ctx.closePath()
  ctx.fillStyle = detail
  ctx.fill()
  floorShadow(ctx, ax, ay + 452, 150, 16, 0.12)
  const apronLogo = logoOn(detail)
  if (apronLogo) drawPic(ctx, apronLogo, ax, ay + 84, 120 * s, 90 * s)
}

// ---- 13 Courier bag ------------------------------------------------------------------------------------------------

const courier: Draw = ({ ctx, box: b, surface, detail, logoOn, settings, own }) => {
  const W = 420
  const H = 430
  const d: [number, number] = [120, -92]
  const left = b.x + b.w / 2 - (W + d[0]) / 2
  const bottom = b.y + b.h - 50
  const top = bottom - H
  floorShadow(ctx, left + W / 2 + d[0] / 2, bottom + 4, (W + d[0]) * 0.6, 36)
  fillPoly(
    ctx,
    [
      [left + W, top],
      [left + W + d[0], top + d[1]],
      [left + W + d[0], bottom + d[1]],
      [left + W, bottom],
    ],
    shade(surface, -0.24),
  )
  // Shoulder straps on the side.
  ctx.fillStyle = shade(surface, -0.45)
  for (const t of [0.28, 0.62]) {
    const sx = left + W + d[0] * t
    const sy = top + d[1] * t
    poly(ctx, [
      [sx, sy + 40],
      [sx + 24, sy + 22],
      [sx + 24, sy + H - 30],
      [sx, sy + H - 12],
    ])
    ctx.fill()
  }
  fillPoly(
    ctx,
    [
      [left, top],
      [left + W, top],
      [left + W + d[0], top + d[1]],
      [left + d[0], top + d[1]],
    ],
    shade(surface, 0.1),
  )
  // The zip around the lid.
  ctx.save()
  ctx.setLineDash([10, 8])
  ctx.strokeStyle = shade(surface, -0.35)
  ctx.lineWidth = 4
  poly(ctx, [
    [left + 16, top - 6],
    [left + W - 8, top - 6],
    [left + W + d[0] - 16, top + d[1] + 6],
    [left + d[0] + 8, top + d[1] + 6],
  ])
  ctx.stroke()
  ctx.restore()
  roundRect(ctx, left, top, W, H, 22)
  ctx.fillStyle = surface
  ctx.fill()
  if (own) printInPath(ctx, own, { x: left, y: top, w: W, h: H })
  // A reflective band in the second colour.
  ctx.fillStyle = detail
  ctx.fillRect(left, top + H * 0.78, W, 34)
  if (own) return
  const logo = logoOn(surface)
  if (logo) drawPic(ctx, logo, left + W / 2, top + H * 0.4, W * 0.72 * settings.scale, H * 0.44 * settings.scale)
}

// ---- 14 Menu boards ------------------------------------------------------------------------------------------------

const menu: Draw = ({ ctx, box: b, p, surface, detail, logoOn, settings, faces, own }) => {
  const W = 400
  const H = 500
  const gap = 36
  const left = b.x + (b.w - (W * 3 + gap * 2)) / 2
  const top = b.y + (b.h - H) / 2 + 10
  const items = p.menu.items.filter((i) => i.name.trim() || i.price.trim())
  const boards = [surface, detail, shade(surface, -0.3)]

  boards.forEach((bg, i) => {
    const x = left + i * (W + gap)
    // Hangers, frame, screen.
    ctx.strokeStyle = '#8b8b8b'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x + W * 0.25, b.y)
    ctx.lineTo(x + W * 0.25, top)
    ctx.moveTo(x + W * 0.75, b.y)
    ctx.lineTo(x + W * 0.75, top)
    ctx.stroke()
    roundRect(ctx, x - 12, top - 12, W + 24, H + 24, 14)
    ctx.fillStyle = '#1B1B1B'
    ctx.fill()
    ctx.fillStyle = bg
    ctx.fillRect(x, top, W, H)
  })

  // Board 1: the participant's design, or the logo and a line.
  const fg1 = readableOn(surface)
  const logo = own ? null : logoOn(surface)
  if (own) coverPic(ctx, own, { x: left, y: top, w: W, h: H })
  if (logo) drawPic(ctx, logo, left + W / 2, top + H * 0.38, W * 0.72 * settings.scale, H * 0.34 * settings.scale)
  if (!own)
    paragraph(ctx, p.menu.tagline || p.keywords.filter((k) => k.trim()).slice(0, 2).join(' · '), { x: left + 30, y: top + H * 0.68, w: W - 60, h: H * 0.26 }, {
    family: faces.heading,
    size: 34,
    minSize: 22,
    weight: 760,
    color: fg1,
    align: 'center',
    lineHeight: 1.15,
  })

  // Board 2: the list.
  const x2 = left + W + gap
  const fg2 = readableOn(detail)
  text(ctx, 'Menyu', x2 + 34, top + 74, { family: faces.heading, size: 44, weight: 800, color: fg2 })
  const list = items.length ? items : [{ name: 'Məhsulun adı', price: '0,00 ₼' }]
  list.slice(0, 4).forEach((item, i) => {
    const y = top + 150 + i * 84
    setText(ctx, { family: faces.body, size: 26, weight: 600, color: fg2 })
    const name = item.name.trim() || '…'
    ctx.fillText(name, x2 + 34, y, W - 170)
    text(ctx, item.price.trim() || '—', x2 + W - 34, y, {
      family: faces.heading,
      size: 28,
      weight: 760,
      color: fg2,
      align: 'right',
    })
    ctx.fillStyle = fg2
    ctx.globalAlpha = 0.25
    ctx.fillRect(x2 + 34, y + 24, W - 68, 2)
    ctx.globalAlpha = 1
  })

  // Board 3: the day's offer — the first item, large.
  const x3 = left + 2 * (W + gap)
  const fg3 = readableOn(boards[2])
  const deal = items[0] ?? { name: 'Günün təklifi', price: '' }
  text(ctx, 'GÜNÜN TƏKLİFİ', x3 + 34, top + 70, { family: faces.body, size: 20, weight: 700, color: fg3, tracking: 3 })
  paragraph(ctx, deal.name || '…', { x: x3 + 34, y: top + 110, w: W - 68, h: 170 }, {
    family: faces.heading,
    size: 46,
    minSize: 28,
    weight: 800,
    color: fg3,
    lineHeight: 1.08,
  })
  text(ctx, deal.price || '', x3 + 34, top + H - 70, { family: faces.heading, size: 92, weight: 850, color: fg3 })
}

// ---- 15 Facade -----------------------------------------------------------------------------------------------------

const facade: Draw = ({ ctx, box: b, surface, detail, logoOn, icon, settings, own }) => {
  const wall = { x: b.x + 170, y: b.y + 34, w: b.w - 340, h: b.h - 84 }
  const ground = wall.y + wall.h
  ctx.fillStyle = '#D9D5CB'
  ctx.fillRect(b.x, ground, b.w, b.y + b.h - ground)
  ctx.fillStyle = '#ECE9E2'
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h)

  // The sign: the logo, large, on the brand colour.
  const sign = { x: wall.x + 30, y: wall.y + 26, w: wall.w - 60, h: 128 }
  ctx.fillStyle = surface
  roundRect(ctx, sign.x, sign.y, sign.w, sign.h, 10)
  ctx.fill()
  const logo = logoOn(surface)
  if (logo) drawPic(ctx, logo, sign.x + sign.w / 2, sign.y + sign.h / 2, sign.w * 0.62 * settings.scale, sign.h * 0.72 * settings.scale)

  // The awning: stripes of the second colour and white, scalloped at the bottom.
  const aTop = sign.y + sign.h + 18
  const aH = 74
  const aL = wall.x + 50
  const aR = wall.x + wall.w - 50
  ctx.save()
  poly(ctx, [
    [aL + 20, aTop],
    [aR - 20, aTop],
    [aR, aTop + aH],
    [aL, aTop + aH],
  ])
  ctx.clip()
  const stripe = 56
  for (let x = aL - stripe, i = 0; x < aR + stripe; x += stripe, i++) {
    ctx.fillStyle = i % 2 ? '#FFFFFF' : detail
    ctx.fillRect(x, aTop, stripe, aH)
  }
  ctx.restore()
  for (let x = aL, i = 0; x < aR; x += stripe, i++) {
    ctx.fillStyle = i % 2 ? '#FFFFFF' : detail
    ctx.beginPath()
    ctx.arc(x + stripe / 2, aTop + aH, stripe / 2, 0, Math.PI)
    ctx.fill()
  }

  // Window and door.
  const winTop = aTop + aH + 46
  const win = { x: wall.x + 50, y: winTop, w: wall.w * 0.58, h: ground - winTop }
  ctx.fillStyle = '#2B2B2B'
  ctx.fillRect(win.x - 8, win.y - 8, win.w + 16, win.h + 8)
  const glass = ctx.createLinearGradient(win.x, win.y, win.x + win.w, win.y + win.h)
  glass.addColorStop(0, '#CFE2E8')
  glass.addColorStop(1, '#93B4C1')
  ctx.fillStyle = glass
  ctx.fillRect(win.x, win.y, win.w, win.h)
  ctx.fillStyle = 'rgb(255 255 255 / 0.28)'
  poly(ctx, [
    [win.x + win.w * 0.12, win.y],
    [win.x + win.w * 0.3, win.y],
    [win.x + win.w * 0.1, win.y + win.h],
    [win.x - 0, win.y + win.h],
  ])
  ctx.fill()
  if (own) {
    // The participant's design as a poster in the window, on white paper with a thin margin.
    const ph = win.h * 0.8
    const pw = ph * 0.74
    const poster = { x: win.x + win.w - pw - 34, y: win.y + (win.h - ph) / 2, w: pw, h: ph }
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(poster.x - 6, poster.y - 6, poster.w + 12, poster.h + 12)
    coverPic(ctx, own, poster)
  }
  const door = { x: win.x + win.w + 60, y: winTop - 10, w: wall.x + wall.w - 50 - (win.x + win.w + 60), h: ground - winTop + 10 }
  ctx.fillStyle = '#2B2B2B'
  ctx.fillRect(door.x - 8, door.y - 8, door.w + 16, door.h + 8)
  ctx.fillStyle = '#A9C3CD'
  ctx.fillRect(door.x, door.y, door.w, door.h)
  ctx.fillStyle = '#2B2B2B'
  ctx.fillRect(door.x + door.w - 26, door.y + door.h * 0.5, 10, 70)
  if (icon) drawPic(ctx, icon, door.x + door.w / 2, door.y + door.h * 0.28, door.w * 0.5, 80)
}

// ---- 16 Instagram post / 17 story ----------------------------------------------------------------------------------

function avatar(ctx: Ctx, icon: Pic | null, cx: number, cy: number, r: number, ring: string | CanvasGradient | null) {
  if (ring) {
    ctx.fillStyle = ring
    ctx.beginPath()
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#E2E2E2'
  ctx.lineWidth = 2
  ctx.stroke()
  if (icon) drawPic(ctx, icon, cx, cy, r * 1.25, r * 1.25)
}

/** A simple auto design when the participant has not uploaded their own. */
function autoDesign(m: MockupInput, area: Box, vertical: boolean) {
  const { ctx, p, surface, detail, settings, faces } = m
  const g = ctx.createLinearGradient(0, area.y, 0, area.y + area.h)
  g.addColorStop(0, surface)
  g.addColorStop(1, shade(surface, vertical ? -0.28 : -0.12))
  ctx.fillStyle = g
  ctx.fillRect(area.x, area.y, area.w, area.h)
  const fg = readableOn(surface)
  const logo = m.logoOn(surface)
  if (logo)
    drawPic(ctx, logo, area.x + area.w / 2, area.y + area.h * (vertical ? 0.4 : 0.4), area.w * 0.7 * settings.scale, area.h * 0.3 * settings.scale)
  const headline = p.social.headline.trim()
  if (headline)
    paragraph(ctx, headline, { x: area.x + area.w * 0.1, y: area.y + area.h * (vertical ? 0.62 : 0.68), w: area.w * 0.8, h: area.h * 0.2 }, {
      family: faces.heading,
      size: vertical ? 30 : 28,
      minSize: 16,
      weight: 800,
      color: fg,
      align: 'center',
      lineHeight: 1.12,
    })
  if (vertical) {
    const pill = { w: area.w * 0.56, h: 40 }
    ctx.fillStyle = detail
    roundRect(ctx, area.x + (area.w - pill.w) / 2, area.y + area.h * 0.86, pill.w, pill.h, 20)
    ctx.fill()
    text(ctx, 'Daha çox', area.x + area.w / 2, area.y + area.h * 0.86 + 21, {
      family: faces.body,
      size: 16,
      weight: 700,
      color: readableOn(detail),
      align: 'center',
      baseline: 'middle',
    })
  }
}

function storyRing(ctx: Ctx, cx: number, cy: number, r: number) {
  const g = ctx.createLinearGradient(cx - r, cy + r, cx + r, cy - r)
  g.addColorStop(0, '#F9CE34')
  g.addColorStop(0.5, '#EE2A7B')
  g.addColorStop(1, '#6228D7')
  return g
}

const post: Draw = (m) => {
  const { ctx, box: b, icon, own, p, faces } = m
  const W = 372
  const headH = 50
  const footH = 44
  const postH = W * 1.25
  const H = headH + postH + footH
  const x = b.x + b.w * 0.36 - W / 2
  const y = b.y + (b.h - H) / 2
  ctx.save()
  ctx.shadowColor = 'rgb(0 0 0 / 0.14)'
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 10
  roundRect(ctx, x, y, W, H, 16)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.restore()
  avatar(ctx, icon, x + 28, y + headH / 2, 15, null)
  text(ctx, handleOf(p), x + 54, y + headH / 2, {
    family: faces.body,
    size: 15,
    weight: 700,
    baseline: 'middle',
  })
  const area = { x, y: y + headH, w: W, h: postH }
  ctx.save()
  ctx.beginPath()
  ctx.rect(area.x, area.y, area.w, area.h)
  ctx.clip()
  if (own) coverPic(ctx, own, area)
  else autoDesign(m, area, false)
  ctx.restore()
  // Heart, comment, send — drawn as simple outlines.
  ctx.strokeStyle = '#161616'
  ctx.lineWidth = 2.4
  const fy = y + headH + postH + footH / 2
  ctx.beginPath()
  ctx.moveTo(x + 26, fy + 8)
  ctx.bezierCurveTo(x + 6, fy - 4, x + 14, fy - 16, x + 26, fy - 6)
  ctx.bezierCurveTo(x + 38, fy - 16, x + 46, fy - 4, x + 26, fy + 8)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x + 70, fy, 10, 0.3, Math.PI * 2 - 0.1)
  ctx.stroke()
  poly(ctx, [
    [x + 98, fy - 9],
    [x + 120, fy - 9],
    [x + 106, fy + 10],
  ])
  ctx.stroke()

  // The profile circle on its own, large: the template asks for the simple icon here.
  const ax = b.x + b.w * 0.74
  const ay = b.y + b.h * 0.44
  avatar(ctx, icon, ax, ay, 110, storyRing(ctx, ax, ay, 118))
  text(ctx, handleOf(p), ax, ay + 170, {
    family: faces.body,
    size: 26,
    weight: 700,
    align: 'center',
  })
}

const story: Draw = (m) => {
  const { ctx, box: b, icon, own, p, faces } = m
  const screenH = 500
  const screenW = screenH * (9 / 16)
  const bezel = 12
  const x = b.x + b.w * 0.36 - screenW / 2
  const y = b.y + (b.h - screenH) / 2
  ctx.save()
  ctx.shadowColor = 'rgb(0 0 0 / 0.2)'
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 12
  roundRect(ctx, x - bezel, y - bezel, screenW + bezel * 2, screenH + bezel * 2, 36)
  ctx.fillStyle = '#111111'
  ctx.fill()
  ctx.restore()
  const area = { x, y, w: screenW, h: screenH }
  ctx.save()
  roundRect(ctx, x, y, screenW, screenH, 26)
  ctx.clip()
  if (own) coverPic(ctx, own, area)
  else autoDesign(m, area, true)
  // The story's own furniture over the picture: progress bars and the author line.
  ctx.fillStyle = 'rgb(255 255 255 / 0.85)'
  roundRect(ctx, x + 12, y + 14, screenW * 0.45, 4, 2)
  ctx.fill()
  ctx.fillStyle = 'rgb(255 255 255 / 0.4)'
  roundRect(ctx, x + 18 + screenW * 0.45, y + 14, screenW * 0.45 - 18, 4, 2)
  ctx.fill()
  avatar(ctx, icon, x + 30, y + 44, 14, null)
  text(ctx, handleOf(p), x + 52, y + 44, {
    family: faces.body,
    size: 14,
    weight: 700,
    color: '#FFFFFF',
    baseline: 'middle',
  })
  ctx.restore()

  const ax = b.x + b.w * 0.74
  const ay = b.y + b.h * 0.44
  avatar(ctx, icon, ax, ay, 110, storyRing(ctx, ax, ay, 118))
  text(ctx, 'Story dairəsi', ax, ay + 170, { family: faces.body, size: 24, weight: 600, color: '#5c5c5c', align: 'center' })
}

export const MOCKUP_DRAW: Record<MockupId, Draw> = { box, wrap, cup, bag, uniform, courier, menu, facade, post, story }

