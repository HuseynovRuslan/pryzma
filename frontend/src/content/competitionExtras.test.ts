import { describe, expect, it } from 'vitest'
import { competitionExtras } from './competitionExtras'

// Every file the site ships under /files: nginx answers a missing one with the SPA's index.html, so a broken
// download link would hand the reader a web page instead of the document.
const shipped = new Set(Object.keys(import.meta.glob('/public/files/**/*')).map((path) => path.replace(/^\/public/, '')))

describe('competition extras', () => {
  it('link only files the site ships', () => {
    const extra = competitionExtras('bildircin-brendbook')
    const links = [extra?.template?.file.href, extra?.conditions?.href]
    expect(links).toEqual([
      '/files/bildircin/Bildircin_brendbook_sablonu.pptx',
      '/files/bildircin/Bildircin_brendbook_musabiqesi.pdf',
    ])
    for (const href of links) expect(shipped, href).toContain(href)
  })
})
