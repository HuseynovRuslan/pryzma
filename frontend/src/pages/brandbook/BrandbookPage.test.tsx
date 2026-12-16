import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CompetitionDetail } from '../../api/types'
import BrandbookPage from './BrandbookPage'

const api = vi.hoisted(() => ({ competition: vi.fn() }))
vi.mock('../../api/endpoints', () => ({ catalog: { competition: api.competition } }))
vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ status: 'anonymous', user: null }) }))

const competition = (slug: string, over: Partial<CompetitionDetail> = {}) =>
  ({
    id: 9,
    slug,
    title: '“Bildirçin” brendbook müsabiqəsi',
    isAcceptingSubmissions: true,
    categoryLabel: null,
    categories: [],
    project: { slug: 'brend-dizayni', name: 'Brend dizaynı', accentColor: '#A04A1C' },
    ...over,
  }) as CompetitionDetail

const renderAt = (slug: string) =>
  render(
    <MemoryRouter initialEntries={[`/competitions/${slug}/brendbook`]}>
      <Routes>
        <Route path="/competitions/:slug/brendbook" element={<BrandbookPage />} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => vi.clearAllMocks())

describe('the online template builder', () => {
  it('opens with the logo step, the live preview and the PPTX still on offer', async () => {
    api.competition.mockResolvedValue(competition('bildircin-brendbook'))
    renderAt('bildircin-brendbook')

    expect(await screen.findByRole('heading', { level: 1, name: 'Şablonu onlayn doldurun' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'PPTX şablonu yükləyin' })).toHaveAttribute(
      'href',
      '/files/bildircin/Bildircin_brendbook_sablonu.pptx',
    )

    const toggles = screen.getAllByRole('button', { expanded: false }).concat(screen.getAllByRole('button', { expanded: true }))
    expect(toggles).toHaveLength(9)
    expect(screen.getByRole('button', { name: /^Ad və loqo/, expanded: true })).toBeInTheDocument()
    expect(screen.getByText('Əsas loqo')).toBeInTheDocument()

    const preview = screen.getByRole('complementary', { name: 'Önizləmə' })
    expect(within(preview).getAllByRole('button', { name: /^\d+\. / })).toHaveLength(18)
    expect(within(preview).getByText(/03 \/ 18/)).toBeInTheDocument()
  })

  it('moves the preview to the page a step fills in', async () => {
    api.competition.mockResolvedValue(competition('bildircin-brendbook'))
    renderAt('bildircin-brendbook')
    fireEvent.click(await screen.findByRole('button', { name: /^Rənglər/ }))
    expect(screen.getByText(/06 \/ 18/)).toBeInTheDocument()
    expect(screen.getByText('Əsas rəng 1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '12. İşçi forması' }))
    expect(screen.getByRole('tab', { name: /İşçi forması/, selected: true })).toBeInTheDocument()
  })

  it('will not send an unfinished brandbook, and says what is left', async () => {
    api.competition.mockResolvedValue(competition('bildircin-brendbook'))
    renderAt('bildircin-brendbook')
    fireEvent.click(await screen.findByRole('button', { name: /Hazırdır: göndərin/ }))

    expect(screen.getByRole('button', { name: 'Bu brendbookla iştirak et' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Əsas loqonu yükləyin.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'İşin adını yazın.' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Əsas loqonu yükləyin.' }))
    expect(screen.getByRole('button', { name: /^Ad və loqo/, expanded: true })).toBeInTheDocument()
  })

  it('offers only the download once entries are closed', async () => {
    api.competition.mockResolvedValue(competition('bildircin-brendbook', { isAcceptingSubmissions: false }))
    renderAt('bildircin-brendbook')
    fireEvent.click(await screen.findByRole('button', { name: /Hazırdır: göndərin/ }))
    expect(screen.queryByRole('button', { name: 'Bu brendbookla iştirak et' })).toBeNull()
    expect(screen.getByRole('button', { name: 'PDF-i yüklə' })).toBeInTheDocument()
  })

  it('does not exist for a competition without an online template', async () => {
    api.competition.mockResolvedValue(competition('novxani'))
    renderAt('novxani')
    expect(await screen.findByText('Bu müsabiqənin onlayn şablonu yoxdur.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Şablonu onlayn doldurun' })).toBeNull()
  })
})
