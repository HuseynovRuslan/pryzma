import { describe, expect, it, vi } from 'vitest'
import {
  MOCKUPS,
  PAGE_COUNT,
  brandNameOf,
  emptyProject,
  entryAnswers,
  fileStem,
  handleOf,
  hexToCmyk,
  missingItems,
  mockupPage,
  normalizeHex,
  readableOn,
  upgradeProject,
  wordCount,
} from './model'
import { drawPage, type Scene } from './pages'
import { buildPdf } from './pdf'

const filled = () => {
  const p = emptyProject()
  p.title = 'Bildirçin — sadə və isti'
  p.idea = 'Şəhərdə sürətli, səliqəli və isti yemək.'
  p.keywords = ['isti', 'sürətli', 'şən', '', '']
  p.colors = [
    { name: 'Közər', hex: '#c0392b', cmyk: '', usage: 'loqo' },
    { name: 'Krem', hex: 'F6E7CF', cmyk: '', usage: 'fon' },
  ]
  p.clearSpace = { x: '«B» hərfinin hündürlüyü', printMm: '20', screenPx: '80' }
  p.menu.items = [
    { name: 'Burger', price: '5,90 ₼' },
    { name: 'Kartof', price: '2,50 ₼' },
    { name: 'Ayran', price: '1,20 ₼' },
    { name: '', price: '' },
  ]
  p.sources = {
    images: { name: 'yoxdur', link: '', license: '' },
    icons: { name: 'yoxdur', link: '', license: '' },
    ai: { tool: 'yoxdur', purpose: '' },
  }
  return p
}

const logo = new Blob(['png'], { type: 'image/png' })

describe('the builder model', () => {
  it('keeps the template: 18 pages, products on pages 8–17', () => {
    expect(PAGE_COUNT).toBe(18)
    expect(MOCKUPS).toHaveLength(10)
    expect(mockupPage('box')).toBe(7)
    expect(mockupPage('story')).toBe(16)
  })

  it('reads and converts colours', () => {
    expect(normalizeHex('c0392b')).toBe('#C0392B')
    expect(normalizeHex('#c39')).toBe('#CC3399')
    expect(normalizeHex('red')).toBeNull()
    expect(hexToCmyk('#000000')).toBe('0 / 0 / 0 / 100')
    expect(hexToCmyk('#FF0000')).toBe('0 / 100 / 100 / 0')
    expect(readableOn('#FFFFFF')).toBe('#161616')
    expect(readableOn('#10262B')).toBe('#FFFFFF')
  })

  it('counts words the way the template limits them', () => {
    expect(wordCount('  bir   iki\nüç ')).toBe(3)
    expect(wordCount('')).toBe(0)
  })

  it('lists what is missing, pointing at the section that fixes it', () => {
    const empty = missingItems(emptyProject(), { own: {} })
    expect(empty.map((m) => m.section)).toEqual(
      expect.arrayContaining(['logo', 'idea', 'colors', 'space', 'menu', 'sources']),
    )
    expect(missingItems(filled(), { main: logo, own: {} })).toEqual([])
    // The title only matters for the participation form.
    const untitled = { ...filled(), title: '' }
    expect(missingItems(untitled, { main: logo, own: {} })).toEqual([])
    expect(missingItems(untitled, { main: logo, own: {} }, { forEntry: true })).toEqual([
      { section: 'send', text: 'İşin adını yazın.' },
    ])
  })

  it('refuses an idea over 80 words and an uploaded font without its file', () => {
    const p = filled()
    p.idea = Array.from({ length: 81 }, (_, i) => `söz${i}`).join(' ')
    p.fonts.heading = { source: 'upload', name: 'Mənim şriftim', license: 'OFL', link: '' }
    const texts = missingItems(p, { main: logo, own: {} }).map((m) => m.text)
    expect(texts).toContain('Brend ideyası ən çox 80 söz olmalıdır.')
    expect(texts).toContain('Başlıq şriftinin faylını yükləyin.')
  })

  it("answers the participation form's text fields", () => {
    expect(entryAnswers(filled())).toEqual({
      title: 'Bildirçin — sadə və isti',
      idea: 'Şəhərdə sürətli, səliqəli və isti yemək.\n\nAçar sözlər: isti, sürətli, şən.',
      colors: '#C0392B, #F6E7CF',
      fonts: 'Archivo, Schibsted Grotesk',
    })
  })

  it('names the brand as the participant writes it', () => {
    const p = emptyProject()
    expect(brandNameOf(p)).toBe('Bildirçin')
    expect(handleOf(p)).toBe('bildircin')
    expect(fileStem(p)).toBe('Bildircin')

    p.brandName = '  Çörək   Şəhəri '
    expect(brandNameOf(p)).toBe('Çörək Şəhəri')
    expect(handleOf(p)).toBe('corekseheri')
    expect(fileStem(p)).toBe('Corek_Seheri')
    p.social.handle = '@corek.az'
    expect(handleOf(p)).toBe('corek.az')

    p.brandName = '   '
    expect(brandNameOf(p)).toBe('Bildirçin')
  })

  it('tells the jury about a renamed brand in the idea', () => {
    const p = filled()
    p.brandName = 'Çörək Şəhəri'
    expect(entryAnswers(p).idea).toBe(
      'Brendin adı: Çörək Şəhəri\n\nŞəhərdə sürətli, səliqəli və isti yemək.\n\nAçar sözlər: isti, sürətli, şən.',
    )
  })

  it('opens an older or partial draft without losing what it has', () => {
    const p = upgradeProject({ title: 'Köhnə', mockups: { cup: { scale: 1.2 } } })
    expect(p.title).toBe('Köhnə')
    expect(p.mockups.cup.scale).toBe(1.2)
    expect(p.mockups.cup.logo).toBe('main')
    expect(p.keywords).toHaveLength(5)
    expect(p.brandName).toBe('Bildirçin')
    expect(upgradeProject(null)).toEqual(emptyProject())
  })
})

describe('the PDF writer', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9])

  it('keeps an Azerbaijani title whole', async () => {
    const pdf = buildPdf([{ jpeg, widthPx: 16, heightPx: 9 }], { widthPt: 960, heightPt: 540, title: 'Çörək' })
    const text = new TextDecoder('latin1').decode(new Uint8Array(await pdf.arrayBuffer()))
    expect(text).toContain('/Title <FEFF00C700F600720259006B>')
  })

  it('writes one page per picture, with an exact cross-reference table', async () => {
    const pdf = buildPdf(
      [
        { jpeg, widthPx: 16, heightPx: 9 },
        { jpeg, widthPx: 16, heightPx: 9 },
      ],
      { widthPt: 960, heightPt: 540, title: 'Bildircin brendbook' },
    )
    expect(pdf.type).toBe('application/pdf')
    const bytes = new Uint8Array(await pdf.arrayBuffer())
    const text = new TextDecoder('latin1').decode(bytes)

    expect(text.startsWith('%PDF-1.4\n')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/Type /Pages /Count 2 /Kids [4 0 R 7 0 R]')
    expect(text).toContain('/MediaBox [0 0 960 540]')
    expect(text.match(/\/Filter \/DCTDecode/g)).toHaveLength(2)

    // Every object sits exactly where the xref table says, and startxref points at the table.
    const startxref = Number(text.match(/startxref\n(\d+)\n%%EOF/)![1])
    expect(text.slice(startxref, startxref + 4)).toBe('xref')
    const entries = text.slice(startxref).match(/^(\d{10}) 00000 n $/gm)!
    expect(entries).toHaveLength(9)
    entries.forEach((entry, i) => {
      const at = Number(entry.slice(0, 10))
      expect(text.slice(at, at + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`)
    })
  })
})

/** A 2D context that accepts every call and draws nothing — enough to run every page's drawing code. */
function fakeContext() {
  const gradient = { addColorStop: vi.fn() }
  const store: Record<string | symbol, unknown> = { letterSpacing: '0px' }
  return new Proxy(store, {
    get(target, key) {
      if (key in target) return target[key]
      if (key === 'measureText') return (s: string) => ({ width: s.length * 10 })
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient
      return () => undefined
    },
    set(target, key, value) {
      target[key] = value
      return true
    },
    has: () => true,
  }) as unknown as CanvasRenderingContext2D
}

describe('the pages', () => {
  const faces = { heading: 'sans-serif', body: 'sans-serif' }
  const pic = { source: {} as CanvasImageSource, width: 400, height: 200 }

  it.each([
    ['an empty draft', emptyProject(), null],
    ['a filled one with a logo', filled(), pic],
  ])('draws all 18 pages of %s without failing', (_, p, main) => {
    const scene: Scene = { p, faces, main, icon: null, monoSource: main, own: {} }
    for (let i = 0; i < PAGE_COUNT; i++) expect(() => drawPage(fakeContext(), i, scene)).not.toThrow()
  })

  it('prints an own design on the product instead of replacing the drawing', () => {
    const design = { source: { design: true } as unknown as CanvasImageSource, width: 800, height: 600 }
    for (const id of MOCKUPS) {
      const p = filled()
      const drawn: unknown[] = []
      let fills = 0
      const ctx = fakeContext()
      ;(ctx as unknown as { drawImage: (src: unknown) => void }).drawImage = (src: unknown) => void drawn.push(src)
      ;(ctx as unknown as { fill: () => void }).fill = () => void fills++
      const scene: Scene = { p, faces, main: pic, icon: null, monoSource: pic, own: { [id]: design } }
      drawPage(ctx, mockupPage(id), scene)
      // The design is on the page, and the product around it is still drawn (it was a bare picture before).
      expect(drawn, id).toContain(design.source)
      expect(fills, id).toBeGreaterThan(2)
    }
  })

  it('never prints a name the template does not ask for', () => {
    const p = filled()
    const written: string[] = []
    const ctx = fakeContext()
    ;(ctx as unknown as { fillText: (s: string) => void }).fillText = (s: string) => void written.push(s)
    const scene: Scene = { p, faces, main: pic, icon: null, monoSource: pic, own: {} }
    for (let i = 0; i < PAGE_COUNT; i++) drawPage(ctx, i, scene)
    expect(written).toContain('BRENDBOOK')
    expect(written).toContain('Bildirçin — Brendbook')
    expect(written.join(' ')).not.toMatch(/Müəllif|Komanda/)
  })

  it("puts the participant's brand name on the cover, every footer and Instagram", () => {
    const p = filled()
    p.brandName = 'Çörək Şəhəri'
    p.showBrandName = true
    const written: string[] = []
    const ctx = fakeContext()
    ;(ctx as unknown as { fillText: (s: string) => void }).fillText = (s: string) => void written.push(s)
    const scene: Scene = { p, faces, main: pic, icon: null, monoSource: pic, own: {} }
    for (let i = 0; i < PAGE_COUNT; i++) drawPage(ctx, i, scene)
    expect(written).toContain('Çörək Şəhəri')
    expect(written.filter((s) => s === 'Çörək Şəhəri — Brendbook')).toHaveLength(PAGE_COUNT - 1)
    expect(written).toContain('corekseheri')
    expect(written.join(' ')).not.toMatch(/Bildir[cç]in/i)
  })
})
