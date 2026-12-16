/**
 * A PDF made of full-page JPEG pictures, written by hand: one page per picture, each picture filling its page.
 *
 * This is the whole of what the builder needs — the pages are drawn on a canvas, so text and shapes arrive as
 * pixels — and it keeps a PDF library out of the bundle. The structure is the plain PDF 1.4 one every reader and
 * the server's PDFium preview accept: catalog → pages → page → content stream + image XObject (DCTDecode).
 */

export interface PdfPage {
  /** A baseline JPEG, as canvas.toBlob('image/jpeg') makes it. */
  jpeg: Uint8Array
  widthPx: number
  heightPx: number
}

const encoder = new TextEncoder()

/** An Info string: plain ASCII as a literal, anything else (ə, ç, ş…) as UTF-16BE hex with a byte-order mark. */
const pdfString = (s: string) => {
  if (/^[\x20-\x7e]*$/.test(s)) return `(${s.replace(/([\\()])/g, '\\$1')})`
  let hex = 'FEFF'
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')
  return `<${hex}>`
}

export function buildPdf(pages: PdfPage[], opts: { widthPt: number; heightPt: number; title: string }): Blob {
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    chunks.push(bytes)
    length += bytes.length
  }
  const object = (id: number, body: string) => {
    offsets[id] = length
    push(`${id} 0 obj\n${body}\nendobj\n`)
  }

  // Object ids: 1 catalog, 2 page tree, 3 info, then three per page (page, contents, image).
  const pageId = (i: number) => 4 + i * 3
  const total = 3 + pages.length * 3

  push('%PDF-1.4\n')
  // The customary binary comment: tells transfer tools the file is not text.
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`)
  object(3, `<< /Title ${pdfString(opts.title)} /Producer (PRIZMA) >>`)

  const w = opts.widthPt.toFixed(2).replace(/\.?0+$/, '')
  const h = opts.heightPt.toFixed(2).replace(/\.?0+$/, '')
  pages.forEach((page, i) => {
    const id = pageId(i)
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    )
    const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`
    object(id + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`)

    offsets[id + 2] = length
    push(
      `${id + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
    )
    push(page.jpeg)
    push('\nendstream\nendobj\n')
  })

  const xref = length
  push(`xref\n0 ${total + 1}\n0000000000 65535 f \n`)
  for (let id = 1; id <= total; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}
