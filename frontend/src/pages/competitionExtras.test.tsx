import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CompetitionDetail } from '../api/types'
import CompetitionDetailPage from './CompetitionDetailPage'

const api = vi.hoisted(() => ({ competition: vi.fn() }))
vi.mock('../api/endpoints', () => ({ catalog: { competition: api.competition } }))
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ status: 'anonymous', user: null }) }))

/** "Bildirçin" as the seeder writes it, once an admin has published it. */
const bildircin = (over: Partial<CompetitionDetail> = {}): CompetitionDetail =>
  ({
    id: 9,
    slug: 'bildircin-brendbook',
    title: '“Bildirçin” brendbook müsabiqəsi',
    shortDescription: 'Yeni fast food brendi «Bildirçin» üçün vahid vizual kimliyin hazırlanması üçün açıq müsabiqə',
    description: '«Bildirçin» yeni açılan fast food brendidir.',
    status: 'Published',
    phase: 'Open',
    isAcceptingSubmissions: true,
    startDate: '2026-12-14T20:00:00+00:00',
    endDate: '2026-12-31T19:59:00+00:00',
    resultsAnnouncedOn: null,
    exhibitionOn: null,
    resultsPublishedAt: null,
    coverImage: null,
    prize: '1-ci yer — 500 AZN + Sertifikat\n2-ci yer — 300 AZN + Sertifikat\n3-cü yer — 200 AZN + Sertifikat',
    nominations: null,
    rules: 'Şablonun səhifə sayını, sırasını və başlıqlarını dəyişməyin.',
    requirements: 'Fərdi və ya ən çox 3 nəfərlik komanda ilə iştirak etmək olar.',
    judgingCriteria:
      'Qalibi əsasən münsiflər seçir: yekun balın 70%-i münsiflərdən, 30%-i ictimai səsvermədən gəlir.\n\n' +
      'Fast food-a uyğunluq — Qutuda, stəkanda və uzaqdan tanınırmı? — 25 bal\n' +
      'Sistemlilik — Loqo, rəng və şrift hər yerdə bir-birinə uyğundurmu? — 25 bal\n' +
      'Tətbiq oluna bilmə — 1–2 rəngli ucuz çapda da işləyirmi? — 20 bal\n' +
      'Aydınlıq — Başqa dizayner bu sənədlə işləyə bilərmi? — 20 bal\n' +
      'Səliqə — Təqdimat səliqəli və oxunaqlıdırmı? — 10 bal\n\n' +
      'Münsiflər ən yaxşı 10 işi seçir.',
    usageTerms: 'İştirakçı təqdim etdiyi işin müəllifi olduğunu təsdiq edir.',
    contactNote: null,
    maxSubmissionsPerUser: 1,
    hasCategories: false,
    categoryLabel: null,
    categories: [],
    voting: 'NotConfigured',
    project: { slug: 'brend-dizayni', name: 'Brend dizaynı', accentColor: '#A04A1C' },
    ...over,
  }) as CompetitionDetail

const renderAt = (slug: string) =>
  render(
    <MemoryRouter initialEntries={[`/competitions/${slug}`]}>
      <Routes>
        <Route path="/competitions/:slug" element={<CompetitionDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-20T08:00:00Z'))
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

describe('a competition with its own extras ("Bildirçin")', () => {
  it('offers the online template beside the way in, the PPTX under it, and the reassurances', async () => {
    api.competition.mockResolvedValue(bildircin())
    renderAt('bildircin-brendbook')

    expect(await screen.findByRole('heading', { level: 1, name: '“Bildirçin” brendbook müsabiqəsi' })).toBeInTheDocument()
    expect(document.querySelector('.comp__project')).toHaveTextContent('Brend dizaynı')
    expect(screen.getAllByRole('button', { name: 'İştirak et' })[0]).toHaveClass('comp__cta')

    const online = screen.getAllByRole('link', { name: 'Şablonu onlayn doldur' })[0]
    expect(online).toHaveClass('comp__cta-alt')
    expect(online).toHaveAttribute('href', '/competitions/bildircin-brendbook/brendbook')

    const download = screen.getByRole('link', { name: 'PPTX şablonu yükləyin' })
    expect(download).toHaveAttribute('href', '/files/bildircin/Bildircin_brendbook_sablonu.pptx')
    expect(download).toHaveAttribute('download')

    for (const line of ['Pulsuz iştirak', 'Peşəkar olmaq şərt deyil', 'Hazır şablonla işləyirsiniz'])
      expect(screen.getByText(line)).toBeInTheDocument()
  })

  it('shows its own steps, the template section and the criteria as a table', async () => {
    api.competition.mockResolvedValue(bildircin())
    renderAt('bildircin-brendbook')

    const steps = await screen.findByRole('region', { name: 'Necə iştirak etməli?' })
    expect(within(steps).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Şablonu doldurun',
      'Brendi yaradın',
      'PDF kimi göndərin',
    ])

    const template = screen.getByRole('region', { name: 'Şablon' })
    expect(within(template).getByRole('link', { name: 'Şablonu onlayn doldur' })).toHaveAttribute(
      'href',
      '/competitions/bildircin-brendbook/brendbook',
    )
    expect(within(template).getByRole('link', { name: 'Şablonu yüklə · PPTX' })).toHaveAttribute(
      'href',
      '/files/bildircin/Bildircin_brendbook_sablonu.pptx',
    )
    expect(within(template).queryByRole('link', { name: /PDF/ })).toBeNull()
    const pages = within(template).getAllByRole('listitem').filter((li) => li.classList.contains('template__page'))
    expect(pages).toHaveLength(18)
    expect(pages[0]).toHaveTextContent('Üz qabığı')
    expect(pages[17]).toHaveTextContent('Mənbələr')

    const rules = screen.getByRole('region', { name: 'Qaydalar' })
    expect(within(rules).getByText('Şablonun səhifə sayını, sırasını və başlıqlarını dəyişməyin.')).toBeInTheDocument()
    const conditions = within(rules).getByRole('link', { name: 'Şərtlər və qaydalar · PDF' })
    expect(conditions).toHaveAttribute('href', '/files/bildircin/Bildircin_brendbook_musabiqesi.pdf')
    expect(conditions).toHaveAttribute('download')

    const judging = screen.getByRole('region', { name: 'Qiymətləndirmə meyarları' })
    const rows = within(within(judging).getByRole('table')).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(5)
    expect(rows[0]).toHaveTextContent('Fast food-a uyğunluq')
    expect(rows[0]).toHaveTextContent('25')
    expect(within(judging).getByText(/70%-i münsiflərdən/)).toBeInTheDocument()
    expect(within(judging).getByText('Münsiflər ən yaxşı 10 işi seçir.')).toBeInTheDocument()
  })

  it('says what this competition asks for at the end, and adds its lines to the panel', async () => {
    api.competition.mockResolvedValue(bildircin())
    renderAt('bildircin-brendbook')

    expect(
      await screen.findByText('Brendbook PDF-ini, loqonu və üz qabığını yükləyin. Göndərdikdən sonra istinad nömrəsi alırsınız.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Nominasiyanı seçin/)).toBeNull()

    const panel = screen.getByRole('complementary', { name: 'İştirak' })
    expect(within(panel).getByText('Komanda')).toBeInTheDocument()
    expect(within(panel).getByText('ən çox 3 nəfər')).toBeInTheDocument()
    expect(within(panel).getByText('PDF, 10 MB-a qədər')).toBeInTheDocument()
  })
})

describe('every other competition', () => {
  it('is drawn as before: the shared steps, no template, no download and its criteria as written', async () => {
    api.competition.mockResolvedValue(
      bildircin({
        slug: 'novxaninin-simvolu',
        title: '“Novxanının simvolu” yaradıcılıq müsabiqəsi',
        judgingCriteria: 'Yerli kimliyə uyğunluq\nOrijinallıq və yaradıcı yanaşma',
        project: { slug: 'abseronun-simvollari', name: 'Abşeronun simvolları', accentColor: '#8C6A3F' },
      }),
    )
    renderAt('novxaninin-simvolu')

    const steps = await screen.findByRole('region', { name: 'Necə iştirak etməli?' })
    expect(within(steps).getByRole('heading', { name: 'İdeyanı hazırla' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Şablon' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Şablonu yüklə' })).toBeNull()
    expect(screen.queryByRole('link', { name: /PDF/ })).toBeNull()
    expect(screen.queryByText('Pulsuz iştirak')).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText(/Nominasiyanı seçin/)).toBeInTheDocument()
    expect(screen.queryByText('Komanda')).toBeNull()
  })
})
