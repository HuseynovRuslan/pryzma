/**
 * The online brandbook builder: the 18-page template filled in on the site instead of in PowerPoint.
 *
 * The participant answers what each page asks, uploads the logo once and sees every page drawn live; the products
 * on pages 8–17 take the logo and colours by themselves. The work is kept in this browser as they go. At the end
 * the site draws the PDF and, with the logo and the cover, hands it to the participation form.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { catalog } from '../../api/endpoints'
import type { CompetitionDetail } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { authPath, participatePath, saveIntent } from '../../auth/intent'
import type { Faces } from '../../brandbook/canvas'
import {
  type Assets,
  type BrandColor,
  type FontChoice,
  type FontSource,
  type LogoChoice,
  MAX_COLORS,
  MAX_IDEA_WORDS,
  MOCKUPS,
  MOCKUP_TASKS,
  type MockupId,
  type MockupSettings,
  PAGE_COUNT,
  PAGE_TITLES,
  type Project,
  type SectionId,
  BRAND_NAME,
  MAX_BRAND_NAME,
  brandNameOf,
  colorAt,
  colorDistance,
  emptyProject,
  entryAnswers,
  fileStem,
  fontDefaults,
  handleOf,
  hexToCmyk,
  missingItems,
  mockupPage,
  normalizeHex,
  upgradeProject,
  wordCount,
} from '../../brandbook/model'
import { renderPage } from '../../brandbook/pages'
import {
  type Decoded,
  buildScene,
  decodeAssets,
  exportCover,
  exportLogo,
  exportPdf,
  isReadableFont,
  resolveFaces,
} from '../../brandbook/render'
import { clearDraft, loadDraft, putHandoff, saveDraft } from '../../brandbook/storage'
import { Breadcrumbs } from '../../components/Breadcrumbs'
import { Check } from '../../components/Icons'
import { NotFoundState, PageError, PageLoading } from '../../components/PageState'
import { competitionExtras } from '../../content/competitionExtras'
import { accentVars } from '../../lib/accent'
import { shortCompetitionTitle } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { useTitle } from '../../lib/useTitle'
import { usePlatform } from '../../platform/context'
import './BrandbookPage.css'

export default function BrandbookPage() {
  const { slug = '' } = useParams()
  const state = useApi((signal) => catalog.competition(slug, signal), [slug])
  useTitle(state.data ? `Onlayn şablon · ${shortCompetitionTitle(state.data.title)}` : undefined)

  if (state.status === 'loading') return <PageLoading />
  if (state.status === 'error') return <PageError error={state.error} onRetry={state.retry} />
  const template = competitionExtras(state.data.slug)?.template
  if (!template?.builder) return <NotFoundState message="Bu müsabiqənin onlayn şablonu yoxdur." />
  return <Builder competition={state.data} pptx={template.file.href} />
}

// ---- Sections ------------------------------------------------------------------------------------------------------

const SECTIONS: { id: SectionId; title: string; pages: string }[] = [
  { id: 'logo', title: 'Ad və loqo', pages: '3–4' },
  { id: 'cover', title: 'Üz qabığı', pages: '1' },
  { id: 'idea', title: 'Brend ideyası', pages: '2' },
  { id: 'colors', title: 'Rənglər', pages: '6' },
  { id: 'fonts', title: 'Şriftlər', pages: '7' },
  { id: 'space', title: 'Qoruyucu sahə', pages: '5' },
  { id: 'products', title: 'Məhsullar', pages: '8–17' },
  { id: 'sources', title: 'Mənbələr', pages: '18' },
  { id: 'send', title: 'Hazırdır: göndərin', pages: '' },
]

/** Where a section's missing item is fixed: the menu and Instagram lines live inside "Məhsullar". */
const sectionOf = (id: SectionId): SectionId => (id === 'menu' || id === 'social' ? 'products' : id)

const PRODUCT_NAMES: Record<MockupId, string> = {
  box: 'Burger qutusu',
  wrap: 'Bükmə kağızı',
  cup: 'Stəkan',
  bag: 'Kağız paket',
  uniform: 'İşçi forması',
  courier: 'Kuryer çantası',
  menu: 'Menyu lövhəsi',
  facade: 'Fasad',
  post: 'Instagram post',
  story: 'Instagram story',
}

/** The name of a product's second colour, where its drawing has one. */
const DETAIL_LABEL: Partial<Record<MockupId, string>> = {
  wrap: 'Kartof qutusunun rəngi',
  cup: 'Qapağın rəngi',
  uniform: 'Önlüyün rəngi',
  courier: 'Zolağın rəngi',
  menu: '2-ci lövhənin rəngi',
  facade: 'Tentin rəngi',
  story: 'Düymənin rəngi',
}

const SURFACE_LABEL: Partial<Record<MockupId, string>> = {
  wrap: 'Bükmə kağızının rəngi',
  cup: 'Gövdənin rəngi',
  uniform: 'Köynək və papağın rəngi',
  menu: '1-ci lövhənin rəngi',
  facade: 'Lövhənin rəngi',
  post: 'Fonun rəngi',
  story: 'Fonun rəngi',
}

function sectionForPage(index: number): { section: SectionId; product?: MockupId } {
  if (index === 0) return { section: 'cover' }
  if (index === 1) return { section: 'idea' }
  if (index === 2 || index === 3) return { section: 'logo' }
  if (index === 4) return { section: 'space' }
  if (index === 5) return { section: 'colors' }
  if (index === 6) return { section: 'fonts' }
  if (index >= 7 && index < 17) return { section: 'products', product: MOCKUPS[index - 7] }
  return { section: 'sources' }
}

function pageForSection(section: SectionId, product: MockupId): number {
  switch (section) {
    case 'logo':
      return 2
    case 'cover':
    case 'send':
      return 0
    case 'idea':
      return 1
    case 'colors':
      return 5
    case 'fonts':
      return 6
    case 'space':
      return 4
    case 'sources':
      return 17
    default:
      return mockupPage(product)
  }
}

const DEFAULT_FACES: Faces = {
  heading: '"Archivo Variable", sans-serif',
  body: '"Schibsted Grotesk Variable", sans-serif',
}

const EMPTY_DECODED: Decoded = { main: null, icon: null, mono: null, own: {}, mainTones: [] }

/** Below this the logo's own colour and the surface under it are too close to tell apart. */
const SWALLOWED = 70

function swallowWarning(tones: string[], surface: string) {
  return tones.some((tone) => colorDistance(tone, surface) < SWALLOWED) ? (
    <p className="bb-warn bb-wide" role="status">
      Loqo bu fonda az seçilir: başqa rəng və ya «Birrəngli» loqo seçin.
    </p>
  ) : null
}

const pad2 = (n: number) => String(n).padStart(2, '0')

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

// ---- The builder ---------------------------------------------------------------------------------------------------

type Busy = { label: string; done: number; total: number } | null
type Notice = { tone: 'error' | 'success' | 'info'; text: ReactNode } | null

function Builder({ competition: c, pptx }: { competition: CompetitionDetail; pptx: string }) {
  const { platformName } = usePlatform()
  const { status: authStatus } = useAuth()
  const navigate = useNavigate()

  const [project, setProject] = useState<Project>(emptyProject)
  const [assets, setAssets] = useState<Assets>({ own: {} })
  const [loaded, setLoaded] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [section, setSection] = useState<SectionId | null>('logo')
  const [product, setProduct] = useState<MockupId>('box')
  const [page, setPage] = useState(2)
  const [decoded, setDecoded] = useState<Decoded>(EMPTY_DECODED)
  const [faces, setFaces] = useState<Faces>(DEFAULT_FACES)
  const [busy, setBusy] = useState<Busy>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const sectionRefs = useRef<Partial<Record<SectionId, HTMLElement | null>>>({})

  // ---- Keeping the work in this browser ----

  useEffect(() => {
    let live = true
    void loadDraft(c.slug).then((draft) => {
      if (!live) return
      if (draft) {
        setProject(upgradeProject(draft.project))
        setAssets({ ...draft.assets, own: draft.assets.own ?? {} })
        setSavedAt(draft.savedAt)
      }
      setLoaded(true)
    })
    return () => {
      live = false
    }
  }, [c.slug])

  useEffect(() => {
    if (!loaded) return
    const timer = window.setTimeout(() => {
      void saveDraft(c.slug, { project, assets }).then(() => setSavedAt(Date.now()))
    }, 700)
    return () => window.clearTimeout(timer)
  }, [project, assets, loaded, c.slug])

  // ---- Pictures and type, ready to draw ----

  useEffect(() => {
    let live = true
    void decodeAssets(assets).then((d) => live && setDecoded(d))
    return () => {
      live = false
    }
  }, [assets])

  const { heading, body } = project.fonts
  useEffect(() => {
    let live = true
    void resolveFaces({ ...emptyProject(), fonts: { heading, body } }, assets).then((f) => live && setFaces(f))
    return () => {
      live = false
    }
    // Only the font choice and files matter here, not every keystroke elsewhere.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heading.source, body.source, assets.headingFont, assets.bodyFont])

  const scene = useMemo(() => buildScene(project, faces, decoded), [project, faces, decoded])

  // ---- Editing ----

  const update = useCallback((patch: (p: Project) => Project) => setProject((p) => patch(p)), [])
  const setAsset = useCallback(
    (key: Exclude<keyof Assets, 'own'>, blob: Blob | undefined) => setAssets((a) => ({ ...a, [key]: blob })),
    [],
  )
  const setOwn = useCallback(
    (id: MockupId, blob: Blob | undefined) => setAssets((a) => ({ ...a, own: { ...a.own, [id]: blob } })),
    [],
  )

  const open = (next: SectionId, nextProduct = product) => {
    setSection(next)
    if (next === 'products') setProduct(nextProduct)
    setPage(pageForSection(next, nextProduct))
  }

  const goToPage = (index: number) => {
    const i = (index + PAGE_COUNT) % PAGE_COUNT
    setPage(i)
    const target = sectionForPage(i)
    setSection(target.section)
    if (target.product) setProduct(target.product)
  }

  const jumpTo = (target: SectionId) => {
    const s = sectionOf(target)
    open(s)
    requestAnimationFrame(() => sectionRefs.current[s]?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const missing = useMemo(() => missingItems(project, assets), [project, assets])
  const missingForEntry = useMemo(() => missingItems(project, assets, { forEntry: true }), [project, assets])

  // ---- The finished files ----

  const makePdf = async () => {
    setBusy({ label: 'PDF hazırlanır', done: 0, total: PAGE_COUNT })
    return exportPdf(scene, (done, total) => setBusy({ label: 'PDF hazırlanır', done, total }))
  }

  const downloadPdf = async () => {
    setNotice(null)
    try {
      download(await makePdf(), `${fileStem(project)}_brendbook.pdf`)
    } catch {
      setNotice({ tone: 'error', text: 'PDF hazırlanmadı. Səhifəni yeniləyib bir daha yoxlayın.' })
    } finally {
      setBusy(null)
    }
  }

  const participate = async () => {
    setNotice(null)
    if (missingForEntry.length || !assets.main || !decoded.main) return
    try {
      const pdf = await makePdf()
      setBusy({ label: 'Loqo və üz qabığı hazırlanır', done: PAGE_COUNT, total: PAGE_COUNT })
      const [cover, logo] = await Promise.all([exportCover(scene), exportLogo(assets.main, decoded.main)])
      const files = {
        brandbook: new File([pdf], 'brendbook.pdf', { type: 'application/pdf' }),
        logo: new File([logo], 'loqo.png', { type: 'image/png' }),
        cover: new File([cover], 'uz-qabigi.jpg', { type: 'image/jpeg' }),
      }
      const handedOver = await putHandoff(c.slug, { answers: entryAnswers(project), files })
      if (!handedOver) {
        // A browser that keeps nothing (some private windows): give the files to the participant instead.
        download(files.brandbook, `${fileStem(project)}_brendbook.pdf`)
        download(files.logo, `${fileStem(project)}_loqo.png`)
        download(files.cover, `${fileStem(project)}_uz_qabigi.jpg`)
        setNotice({
          tone: 'info',
          text: (
            <>
              Brauzer faylları formaya ötürə bilmədi, ona görə PDF, loqo və üz qabığı kompüterinizə yükləndi. İndi{' '}
              <Link to={participatePath(c.slug)}>iştirak formasına keçin</Link> və onları orada əlavə edin.
            </>
          ),
        })
        return
      }
      saveIntent({
        competitionSlug: c.slug,
        competitionTitle: c.title,
        projectName: c.project.name,
        categorySlug: null,
        categoryName: null,
        categoryLabel: c.categoryLabel,
      })
      const target = participatePath(c.slug)
      navigate(authStatus === 'authenticated' ? target : authPath('login', target))
    } catch {
      setNotice({ tone: 'error', text: 'Fayllar hazırlanmadı. Səhifəni yeniləyib bir daha yoxlayın.' })
    } finally {
      setBusy(null)
    }
  }

  const startOver = async () => {
    if (!window.confirm('Doldurduğunuz hər şey və yüklədiyiniz fayllar bu brauzerdən silinsin?')) return
    await clearDraft(c.slug)
    setProject(emptyProject())
    setAssets({ own: {} })
    setSavedAt(null)
    open('logo')
  }

  if (!loaded) return <PageLoading />

  const doneSections = new Set(SECTIONS.map((s) => s.id).filter((id) => !missing.some((m) => sectionOf(m.section) === id)))

  return (
    <div className="container bb" style={accentVars(c.project.accentColor)}>
      <Breadcrumbs
        className="bb__crumbs"
        items={[
          { label: platformName, to: '/' },
          { label: shortCompetitionTitle(c.title), to: `/competitions/${encodeURIComponent(c.slug)}` },
          { label: 'Onlayn şablon' },
        ]}
      />

      <header className="bb__head">
        <p className="bb__eyebrow">Brendbook · 18 səhifə · 16:9</p>
        <h1 className="bb__title">Şablonu onlayn doldurun</h1>
        <p className="bb__lead">
          Loqonu bir dəfə yükləyin: o, 10 məhsulun üstünə özü düşür. Hər dəyişiklik sağdakı səhifədə dərhal görünür,
          iş bu brauzerdə özü yadda qalır. Sonda PDF özü yaranır və iştirak formasına əlavə olunur.
        </p>
        <p className="bb__alt">
          PowerPoint, Google Slides və ya Canva-da işləmək istəyirsiniz?{' '}
          <a href={pptx} download>
            PPTX şablonu yükləyin
          </a>
          .
        </p>
      </header>

      <div className="bb__layout">
        <Preview scene={scene} page={page} onPage={goToPage} savedAt={savedAt} />

        <div className="bb__editor">
          {SECTIONS.map((s, i) => (
            <Section
              key={s.id}
              n={i + 1}
              id={s.id}
              title={s.title}
              pages={s.pages}
              open={section === s.id}
              done={s.id !== 'send' && doneSections.has(s.id)}
              onToggle={() => (section === s.id ? setSection(null) : open(s.id))}
              sectionRef={(el) => {
                sectionRefs.current[s.id] = el
              }}
            >
              {s.id === 'logo' && (
                <LogoSection p={project} update={update} assets={assets} decoded={decoded} setAsset={setAsset} />
              )}
              {s.id === 'cover' && <CoverSection p={project} update={update} tones={decoded.mainTones} />}
              {s.id === 'idea' && <IdeaSection p={project} update={update} />}
              {s.id === 'colors' && <ColorsSection p={project} update={update} />}
              {s.id === 'fonts' && <FontsSection p={project} assets={assets} update={update} setAsset={setAsset} />}
              {s.id === 'space' && <SpaceSection p={project} update={update} />}
              {s.id === 'products' && (
                <ProductsSection
                  p={project}
                  assets={assets}
                  tones={decoded.mainTones}
                  product={product}
                  onProduct={(id) => open('products', id)}
                  update={update}
                  setOwn={setOwn}
                />
              )}
              {s.id === 'sources' && <SourcesSection p={project} update={update} />}
              {s.id === 'send' && (
                <SendSection
                  p={project}
                  update={update}
                  missing={missingForEntry}
                  accepting={c.isAcceptingSubmissions}
                  busy={busy}
                  notice={notice}
                  onJump={jumpTo}
                  onParticipate={() => void participate()}
                  onDownload={() => void downloadPdf()}
                  onStartOver={() => void startOver()}
                />
              )}
            </Section>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---- Preview -------------------------------------------------------------------------------------------------------

function Preview({
  scene,
  page,
  onPage,
  savedAt,
}: {
  scene: ReturnType<typeof buildScene>
  page: number
  onPage: (index: number) => void
  savedAt: number | null
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const thumbRefs = useRef<(HTMLCanvasElement | null)[]>([])
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  // The big page: redrawn on the next frame after any change, at the screen's own sharpness.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !width) return
    const frame = requestAnimationFrame(() => {
      const px = Math.min(1600, Math.round(width * Math.min(window.devicePixelRatio || 1, 2)))
      renderPage(canvas, page, scene, px)
    })
    return () => cancelAnimationFrame(frame)
  }, [scene, page, width])

  // The 18 small pages: a moment after typing stops, so typing stays smooth.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      thumbRefs.current.forEach((canvas, i) => canvas && renderPage(canvas, i, scene, 224))
    }, 350)
    return () => window.clearTimeout(timer)
  }, [scene])

  return (
    <aside className="bb__preview" aria-label="Önizləmə">
      <div className="bb__stage" ref={stageRef}>
        <canvas
          ref={canvasRef}
          className="bb__canvas"
          role="img"
          aria-label={`${page + 1}-ci səhifə: ${PAGE_TITLES[page]}`}
        />
      </div>
      <div className="bb__pager">
        <button type="button" className="bb__pager-btn" onClick={() => onPage(page - 1)} aria-label="Əvvəlki səhifə">
          <span aria-hidden="true">‹</span>
        </button>
        <p className="bb__pager-label" aria-live="polite">
          <span className="tabular">
            {pad2(page + 1)} / {PAGE_COUNT}
          </span>{' '}
          · {PAGE_TITLES[page]}
        </p>
        <button type="button" className="bb__pager-btn" onClick={() => onPage(page + 1)} aria-label="Növbəti səhifə">
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <ol role="list" className="bb__thumbs">
        {PAGE_TITLES.map((title, i) => (
          <li key={title}>
            <button
              type="button"
              className="bb__thumb"
              aria-current={i === page ? 'page' : undefined}
              aria-label={`${i + 1}. ${title}`}
              onClick={() => onPage(i)}
            >
              <canvas
                ref={(el) => {
                  thumbRefs.current[i] = el
                }}
                className="bb__thumb-canvas"
                aria-hidden="true"
              />
              <span className="bb__thumb-n tabular" aria-hidden="true">
                {i + 1}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="bb__saved">
        {savedAt
          ? `Bu brauzerdə yadda saxlanıldı · ${new Date(savedAt).toLocaleTimeString('az', { hour: '2-digit', minute: '2-digit' })}`
          : 'İş bu brauzerdə özü yadda saxlanılır.'}
      </p>
    </aside>
  )
}

// ---- Building blocks -----------------------------------------------------------------------------------------------

function Section({
  n,
  id,
  title,
  pages,
  open,
  done,
  onToggle,
  sectionRef,
  children,
}: {
  n: number
  id: SectionId
  title: string
  pages: string
  open: boolean
  done: boolean
  onToggle: () => void
  sectionRef: (el: HTMLElement | null) => void
  children: ReactNode
}) {
  const bodyId = `bb-${id}`
  return (
    <section className={`bb-sec${open ? ' bb-sec--open' : ''}`} ref={sectionRef}>
      <h2 className="bb-sec__heading">
        <button type="button" className="bb-sec__toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className={`bb-sec__n tabular${done ? ' bb-sec__n--done' : ''}`} aria-hidden="true">
            {done ? <Check size={14} /> : n}
          </span>
          <span className="bb-sec__title">{title}</span>
          {pages && <span className="bb-sec__pages">{pages.includes('–') ? `${pages}-cü səh.` : `${pages}-ci səh.`}</span>}
          {done && <span className="visually-hidden"> — hazırdır</span>}
          <span className="bb-sec__chevron" aria-hidden="true" />
        </button>
      </h2>
      <div id={bodyId} className="bb-sec__body" hidden={!open}>
        {open && children}
      </div>
    </section>
  )
}

function Field({
  label,
  hint,
  children,
  wide = false,
}: {
  label: string
  hint?: ReactNode
  children: (id: string, describedBy?: string) => ReactNode
  wide?: boolean
}) {
  const id = useId()
  return (
    <div className={`field${wide ? ' bb-wide' : ''}`}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      {children(id, hint ? `${id}-hint` : undefined)}
      {hint && (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      )}
    </div>
  )
}

function Text({
  label,
  hint,
  value,
  onChange,
  placeholder,
  maxLength = 120,
  wide,
  inputMode,
}: {
  label: string
  hint?: ReactNode
  value: string
  onChange: (value: string) => void
  placeholder?: string
  maxLength?: number
  wide?: boolean
  inputMode?: 'text' | 'numeric' | 'decimal' | 'url'
}) {
  return (
    <Field label={label} hint={hint} wide={wide}>
      {(id, describedBy) => (
        <input
          id={id}
          className="input"
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          inputMode={inputMode}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  )
}

/** A picture the participant adds: shown small on a checkerboard (so transparency is visible), changeable, removable. */
function FilePick({
  label,
  hint,
  accept,
  blob,
  onPick,
  check,
  kind = 'image',
}: {
  label: string
  hint?: ReactNode
  accept: string
  blob: Blob | undefined
  onPick: (blob: Blob | undefined) => void
  /** Returns a problem with the picked file, if any. */
  check?: (file: File) => Promise<string | undefined> | string | undefined
  kind?: 'image' | 'font'
}) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  const url = useMemo(() => (blob && kind === 'image' ? URL.createObjectURL(blob) : null), [blob, kind])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  const pick = async (file: File | undefined) => {
    if (!file) return
    const problem = check ? await check(file) : undefined
    setError(problem)
    if (!problem) onPick(file)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="field bb-file">
      <span className="field__label" id={`${id}-label`}>
        {label}
      </span>
      <div className="bb-file__row">
        {kind === 'image' && (
          <span className={`bb-file__thumb${url ? '' : ' bb-file__thumb--empty'}`} aria-hidden="true">
            {url && <img src={url} alt="" />}
          </span>
        )}
        {kind === 'font' && blob && (
          <span className="bb-file__name">{blob instanceof File ? blob.name : 'Şrift faylı'}</span>
        )}
        <span className="bb-file__actions">
          <button type="button" className="btn btn--sm" onClick={() => inputRef.current?.click()} aria-describedby={`${id}-label`}>
            {blob ? 'Dəyişdir' : 'Fayl seç'}
          </button>
          {blob && (
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => onPick(undefined)}>
              Sil
            </button>
          )}
        </span>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="visually-hidden"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>
      {hint && <p className="field__hint">{hint}</p>}
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

const MAX_PICTURE_MB = 15

const pictureCheck = (file: File) => {
  if (!/^image\/(png|svg\+xml|webp|jpeg)$/.test(file.type) && !/\.(png|svg|webp|jpe?g)$/i.test(file.name))
    return 'Bu fayl şəkil deyil: PNG, SVG, WebP və ya JPEG seçin.'
  if (file.size > MAX_PICTURE_MB * 1024 * 1024) return `Şəkil ${MAX_PICTURE_MB} MB-dan böyük olmamalıdır.`
  return undefined
}

const logoCheck = (file: File) => {
  if (!/^image\/(png|svg\+xml|webp)$/.test(file.type) && !/\.(png|svg|webp)$/i.test(file.name))
    return 'Loqo üçün şəffaf fonlu PNG və ya SVG seçin.'
  return pictureCheck(file)
}

/** A choice of one of the palette's colours (or white), as swatches. */
function Swatches({
  label,
  p,
  value,
  onChange,
  withWhite = false,
}: {
  label: string
  p: Project
  value: number
  onChange: (index: number) => void
  withWhite?: boolean
}) {
  const options = [...(withWhite ? [-1] : []), ...p.colors.map((_, i) => i)]
  return (
    <fieldset className="bb-swatches">
      <legend className="field__label">{label}</legend>
      <div className="bb-swatches__row">
        {options.map((i) => {
          const hex = colorAt(p, i)
          const name = i < 0 ? 'Ağ' : p.colors[i].name.trim() || normalizeHex(p.colors[i].hex) || `Rəng ${i + 1}`
          return (
            <label key={i} className="bb-swatch" title={name}>
              <input type="radio" checked={value === i} onChange={() => onChange(i)} className="visually-hidden" />
              <span className="bb-swatch__chip" style={{ background: hex }} aria-hidden="true" />
              <span className="visually-hidden">{name}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

type Update = (patch: (p: Project) => Project) => void

// ---- 1. Logo -------------------------------------------------------------------------------------------------------

function LogoSection({
  p,
  update,
  assets,
  decoded,
  setAsset,
}: {
  p: Project
  update: Update
  assets: Assets
  decoded: Decoded
  setAsset: (key: 'main' | 'icon' | 'mono', blob: Blob | undefined) => void
}) {
  const smallPng = assets.main?.type === 'image/png' && decoded.main && decoded.main.width < 2000
  return (
    <div className="bb-grid">
      <Text
        label="Brendin adı"
        value={p.brandName}
        maxLength={MAX_BRAND_NAME}
        placeholder={BRAND_NAME}
        wide
        hint="Üz qabığında, hər səhifənin altında, Instagram maketlərində və faylların adında bu ad yazılır."
        onChange={(v) => update((x) => ({ ...x, brandName: v }))}
      />
      <FilePick
        label="Əsas loqo"
        accept=".png,.svg,.webp,image/png,image/svg+xml,image/webp"
        blob={assets.main}
        onPick={(b) => setAsset('main', b)}
        check={logoCheck}
        hint={
          smallPng ? (
            <span className="bb-warn">
              Loqonun eni {Math.round(decoded.main!.width)} px-dir. İştirak forması ən azı 2000 px istəyir: böyük PNG
              və ya SVG yükləyin.
            </span>
          ) : (
            'Şəffaf fonda PNG (eni ən azı 2000 px) və ya SVG. Formaya PNG kimi gedir.'
          )
        }
      />
      <FilePick
        label="Sadə ikon (istəyə bağlı)"
        accept=".png,.svg,.webp,image/png,image/svg+xml,image/webp"
        blob={assets.icon}
        onPick={(b) => setAsset('icon', b)}
        check={logoCheck}
        hint="Sosial media avatarı üçün. Yükləməsəniz, əsas loqo götürülür."
      />
      <FilePick
        label="Birrəngli variant (istəyə bağlı)"
        accept=".png,.svg,.webp,image/png,image/svg+xml,image/webp"
        blob={assets.mono}
        onPick={(b) => setAsset('mono', b)}
        check={logoCheck}
        hint="Ştamp və 1 rəngli çap üçün. Yükləməsəniz, əsas loqodan özü düzəlir."
      />
    </div>
  )
}

// ---- 2. Cover ------------------------------------------------------------------------------------------------------

function CoverSection({ p, update, tones }: { p: Project; update: Update; tones: string[] }) {
  return (
    <div className="bb-grid">
      <Swatches
        label="Üz qabığının fonu"
        p={p}
        value={p.coverBackground}
        withWhite
        onChange={(i) => update((x) => ({ ...x, coverBackground: i }))}
      />
      {swallowWarning(tones, colorAt(p, p.coverBackground))}
      <label className="check">
        <input
          type="checkbox"
          checked={p.showBrandName}
          onChange={(e) => update((x) => ({ ...x, showBrandName: e.target.checked }))}
        />
        <span>
          Loqonun altında «{brandNameOf(p)}» yazısı da olsun
          <span className="field__hint bb-block">Loqoda ad artıq yazılıbsa, bunu seçməyin.</span>
        </span>
      </label>
    </div>
  )
}

// ---- 3. Idea -------------------------------------------------------------------------------------------------------

function IdeaSection({ p, update }: { p: Project; update: Update }) {
  const words = wordCount(p.idea)
  const over = words > MAX_IDEA_WORDS
  return (
    <div className="bb-grid">
      <Field
        label="Brend nəyi ifadə edir, kimin üçündür, nə ilə fərqlənir?"
        wide
        hint={
          <span className={over ? 'bb-warn' : undefined} aria-live="polite">
            {words} / {MAX_IDEA_WORDS} söz
          </span>
        }
      >
        {(id, describedBy) => (
          <textarea
            id={id}
            className="input bb-textarea"
            rows={6}
            value={p.idea}
            aria-invalid={over || undefined}
            aria-describedby={describedBy}
            onChange={(e) => update((x) => ({ ...x, idea: e.target.value }))}
          />
        )}
      </Field>
      <fieldset className="bb-keywords bb-wide">
        <legend className="field__label">Açar sözlər: 3–5 söz</legend>
        <div className="bb-keywords__row">
          {p.keywords.map((k, i) => (
            <input
              key={i}
              className="input"
              value={k}
              maxLength={30}
              aria-label={`Açar söz ${i + 1}${i >= 3 ? ' (istəyə bağlı)' : ''}`}
              placeholder={i >= 3 ? `${i + 1} (istəyə bağlı)` : `Açar söz ${i + 1}`}
              onChange={(e) =>
                update((x) => ({ ...x, keywords: x.keywords.map((w, j) => (j === i ? e.target.value : w)) }))
              }
            />
          ))}
        </div>
      </fieldset>
    </div>
  )
}

// ---- 4. Colours ----------------------------------------------------------------------------------------------------

function ColorsSection({ p, update }: { p: Project; update: Update }) {
  const setColor = (i: number, patch: Partial<BrandColor>) =>
    update((x) => ({ ...x, colors: x.colors.map((c, j) => (j === i ? { ...c, ...patch } : c)) }))
  const remove = (i: number) => update((x) => ({ ...x, colors: x.colors.filter((_, j) => j !== i) }))
  const add = () =>
    update((x) => ({ ...x, colors: [...x.colors, { name: '', hex: '#2B2B2B', cmyk: '', usage: '' }] }))

  return (
    <div className="bb-colors">
      {p.colors.map((c, i) => {
        const hex = normalizeHex(c.hex)
        return (
          <fieldset key={i} className="bb-color">
            <legend className="bb-color__legend">
              {i < 2 ? `Əsas rəng ${i + 1}` : `Köməkçi rəng ${i - 1}`}
              {i >= 2 && (
                <button type="button" className="btn btn--sm btn--ghost bb-color__remove" onClick={() => remove(i)}>
                  Sil
                </button>
              )}
            </legend>
            <div className="bb-color__pick">
              <input
                type="color"
                className="bb-color__well"
                value={(hex ?? '#000000').toLowerCase()}
                aria-label={`${i < 2 ? 'Əsas' : 'Köməkçi'} rəng: seçici`}
                onChange={(e) => setColor(i, { hex: e.target.value.toUpperCase() })}
              />
              <Text
                label="HEX"
                value={c.hex}
                maxLength={7}
                hint={hex ? undefined : <span className="bb-warn">Məsələn: #C0392B</span>}
                onChange={(v) => setColor(i, { hex: v })}
              />
            </div>
            <Text label="Rəngin adı" value={c.name} maxLength={40} onChange={(v) => setColor(i, { name: v })} />
            <Text
              label="CMYK"
              value={c.cmyk}
              maxLength={30}
              placeholder={hex ? hexToCmyk(hex) : ''}
              hint="Boş qalsa, HEX-dən hesablanır."
              onChange={(v) => setColor(i, { cmyk: v })}
            />
            <Text
              label="Harada istifadə olunur"
              value={c.usage}
              maxLength={90}
              placeholder="Məsələn: loqo, qablaşdırma"
              onChange={(v) => setColor(i, { usage: v })}
            />
          </fieldset>
        )
      })}
      {p.colors.length < MAX_COLORS && (
        <button type="button" className="btn bb-colors__add" onClick={add}>
          + Köməkçi rəng əlavə et
        </button>
      )}
    </div>
  )
}

// ---- 5. Fonts ------------------------------------------------------------------------------------------------------

const FONT_OPTIONS: { value: FontSource; label: string }[] = [
  { value: 'archivo', label: 'Archivo' },
  { value: 'schibsted', label: 'Schibsted Grotesk' },
  { value: 'upload', label: 'Öz şrift faylım' },
]

const fontCheck = async (file: File) => {
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) return 'Şrift faylı seçin: TTF, OTF, WOFF və ya WOFF2.'
  if (file.size > 8 * 1024 * 1024) return 'Şrift faylı 8 MB-dan böyük olmamalıdır.'
  return (await isReadableFont(file)) ? undefined : 'Brauzer bu şrifti aça bilmədi: başqa fayl seçin.'
}

function FontsSection({
  p,
  assets,
  update,
  setAsset,
}: {
  p: Project
  assets: Assets
  update: Update
  setAsset: (key: 'headingFont' | 'bodyFont', blob: Blob | undefined) => void
}) {
  const card = (key: 'heading' | 'body', title: string) => {
    const f = p.fonts[key]
    const set = (patch: Partial<FontChoice>) =>
      update((x) => ({ ...x, fonts: { ...x.fonts, [key]: { ...x.fonts[key], ...patch } } }))
    const fileKey = key === 'heading' ? 'headingFont' : 'bodyFont'
    return (
      <fieldset className="bb-font">
        <legend className="bb-color__legend">{title}</legend>
        <Field label="Şrift">
          {(id) => (
            <select
              id={id}
              className="input"
              value={f.source}
              onChange={(e) => {
                const source = e.target.value as FontSource
                set({ source, ...fontDefaults(source) })
              }}
            >
              {FONT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        {f.source === 'upload' && (
          <FilePick
            label="Şrift faylı"
            kind="font"
            accept=".ttf,.otf,.woff,.woff2"
            blob={assets[fileKey]}
            onPick={(b) => setAsset(fileKey, b)}
            check={fontCheck}
            hint="TTF, OTF, WOFF və ya WOFF2. Pulsuz və Azərbaycan hərfləri olan şrift seçin."
          />
        )}
        <Text label="Şriftin adı" value={f.name} maxLength={60} onChange={(v) => set({ name: v })} />
        <Text
          label="Lisenziya"
          value={f.license}
          maxLength={60}
          placeholder="Məsələn: SIL Open Font License 1.1"
          onChange={(v) => set({ license: v })}
        />
        <Text
          label="Mənbə (link)"
          value={f.link}
          maxLength={120}
          placeholder="fonts.google.com/…"
          onChange={(v) => set({ link: v })}
        />
      </fieldset>
    )
  }
  return (
    <div className="bb-grid">
      <p className="bb-note bb-wide">
        Ən çox 2 pulsuz şrift. 7-ci səhifədə ə, ğ, ı, ö, ü, ç, ş hərflərinin düzgün göründüyünü yoxlayın.
      </p>
      {card('heading', 'Başlıq şrifti')}
      {card('body', 'Mətn şrifti')}
    </div>
  )
}

// ---- 6. Clear space ------------------------------------------------------------------------------------------------

function SpaceSection({ p, update }: { p: Project; update: Update }) {
  const set = (patch: Partial<Project['clearSpace']>) =>
    update((x) => ({ ...x, clearSpace: { ...x.clearSpace, ...patch } }))
  return (
    <div className="bb-grid">
      <Text
        label="Qoruyucu sahə: X nəyə bərabərdir?"
        wide
        value={p.clearSpace.x}
        maxLength={80}
        placeholder="Məsələn: loqodakı «B» hərfinin hündürlüyü"
        hint="Loqonun ətrafında boş qalmalı sahə. Səhifədə X işarələri ilə özü çəkilir."
        onChange={(v) => set({ x: v })}
      />
      <Text
        label="Minimum ölçü: çap (mm)"
        value={p.clearSpace.printMm}
        maxLength={10}
        inputMode="decimal"
        placeholder="20"
        onChange={(v) => set({ printMm: v })}
      />
      <Text
        label="Minimum ölçü: ekran (px)"
        value={p.clearSpace.screenPx}
        maxLength={10}
        inputMode="numeric"
        placeholder="80"
        onChange={(v) => set({ screenPx: v })}
      />
    </div>
  )
}

// ---- 7. Products ---------------------------------------------------------------------------------------------------

const LOGO_CHOICES: { value: LogoChoice; label: string }[] = [
  { value: 'main', label: 'Əsas loqo' },
  { value: 'icon', label: 'İkon' },
  { value: 'mono', label: 'Birrəngli' },
]

function ProductsSection({
  p,
  assets,
  tones,
  product,
  onProduct,
  update,
  setOwn,
}: {
  p: Project
  assets: Assets
  tones: string[]
  product: MockupId
  onProduct: (id: MockupId) => void
  update: Update
  setOwn: (id: MockupId, blob: Blob | undefined) => void
}) {
  const m = p.mockups[product]
  const set = (patch: Partial<MockupSettings>) =>
    update((x) => ({ ...x, mockups: { ...x.mockups, [product]: { ...x.mockups[product], ...patch } } }))
  const social = product === 'post' || product === 'story'
  const own = assets.own[product]

  return (
    <div className="bb-products">
      <div className="bb-chips" role="tablist" aria-label="Məhsul">
        {MOCKUPS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === product}
            className="bb-chip"
            onClick={() => onProduct(id)}
          >
            <span className="tabular bb-chip__n">{mockupPage(id) + 1}</span> {PRODUCT_NAMES[id]}
          </button>
        ))}
      </div>

      <div className="bb-grid" role="tabpanel" aria-label={PRODUCT_NAMES[product]}>
        <p className="bb-note bb-wide">{MOCKUP_TASKS[product]}</p>

        {!(own && !social) && (
          <>
            <Swatches
              label={SURFACE_LABEL[product] ?? 'Məhsulun rəngi'}
              p={p}
              value={m.surface}
              onChange={(i) => set({ surface: i })}
            />
            {DETAIL_LABEL[product] && (
              <Swatches label={DETAIL_LABEL[product]} p={p} value={m.detail} onChange={(i) => set({ detail: i })} />
            )}
            {m.logo === 'main' && !own && swallowWarning(tones, colorAt(p, m.surface))}
            {!(social && own) && (
              <>
                <fieldset className="bb-radios">
                  <legend className="field__label">Hansı loqo</legend>
                  <div className="bb-radios__row">
                    {LOGO_CHOICES.map((o) => (
                      <label key={o.value} className="bb-radio">
                        <input type="radio" checked={m.logo === o.value} onChange={() => set({ logo: o.value })} />
                        <span>{o.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Field label="Loqonun ölçüsü">
                  {(id) => (
                    <input
                      id={id}
                      type="range"
                      className="bb-range"
                      min={0.6}
                      max={1.4}
                      step={0.05}
                      value={m.scale}
                      aria-valuetext={`${Math.round(m.scale * 100)}%`}
                      onChange={(e) => set({ scale: Number(e.target.value) })}
                    />
                  )}
                </Field>
              </>
            )}
          </>
        )}

        {product === 'menu' && (
          <fieldset className="bb-menu bb-wide">
            <legend className="field__label">Menyu: 3–4 məhsulun adı və qiyməti</legend>
            <Text
              label="1-ci lövhədəki qısa yazı (istəyə bağlı)"
              wide
              value={p.menu.tagline}
              maxLength={60}
              placeholder="Məsələn: İsti, təzə, sürətli"
              onChange={(v) => update((x) => ({ ...x, menu: { ...x.menu, tagline: v } }))}
            />
            {p.menu.items.map((item, i) => (
              <div key={i} className="bb-menu__row">
                <input
                  className="input"
                  value={item.name}
                  maxLength={32}
                  aria-label={`${i + 1}-ci məhsulun adı`}
                  placeholder={`${i + 1}. Məhsulun adı${i === 3 ? ' (istəyə bağlı)' : ''}`}
                  onChange={(e) =>
                    update((x) => ({
                      ...x,
                      menu: {
                        ...x.menu,
                        items: x.menu.items.map((it, j) => (j === i ? { ...it, name: e.target.value } : it)),
                      },
                    }))
                  }
                />
                <input
                  className="input bb-menu__price"
                  value={item.price}
                  maxLength={10}
                  aria-label={`${i + 1}-ci məhsulun qiyməti`}
                  placeholder="5,90 ₼"
                  onChange={(e) =>
                    update((x) => ({
                      ...x,
                      menu: {
                        ...x.menu,
                        items: x.menu.items.map((it, j) => (j === i ? { ...it, price: e.target.value } : it)),
                      },
                    }))
                  }
                />
              </div>
            ))}
            <p className="field__hint">Birinci məhsul 3-cü lövhədə «günün təklifi» kimi böyük yazılır.</p>
          </fieldset>
        )}

        {social && (
          <>
            <Text
              label="Instagram adı"
              value={p.social.handle}
              maxLength={30}
              placeholder={handleOf({ ...p, social: { ...p.social, handle: '' } })}
              hint="Boş qalsa, brendin adından düzəlir."
              onChange={(v) => update((x) => ({ ...x, social: { ...x.social, handle: v.replace(/^@/, '') } }))}
            />
            {!own && (
              <Text
                label="Postdakı başlıq (istəyə bağlı)"
                value={p.social.headline}
                maxLength={60}
                placeholder="Məsələn: Yeni menyu artıq burada"
                onChange={(v) => update((x) => ({ ...x, social: { ...x.social, headline: v } }))}
              />
            )}
          </>
        )}

        <FilePick
          label={
            social
              ? `Öz dizaynınız: ${product === 'post' ? '4:5 (1080×1350)' : '9:16 (1080×1920)'}`
              : 'Öz maketiniz (istəyə bağlı)'
          }
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          blob={own}
          onPick={(b) => setOwn(product, b)}
          check={pictureCheck}
          hint={
            social
              ? 'Yükləməsəniz, loqo və başlıqdan sadə dizayn qurulur.'
              : 'Başqa proqramda hazırladığınız maketin şəkli. Yükləsəniz, çəkilmiş məhsulun yerində o göstərilir.'
          }
        />

        <Field label="Qısa izah (istəyə bağlı)" hint="1–2 cümlə: səhifənin altında görünür." wide>
          {(id, describedBy) => (
            <textarea
              id={id}
              className="input bb-textarea bb-textarea--short"
              rows={2}
              maxLength={200}
              value={m.note}
              aria-describedby={describedBy}
              onChange={(e) => set({ note: e.target.value })}
            />
          )}
        </Field>
      </div>
    </div>
  )
}

// ---- 8. Sources ----------------------------------------------------------------------------------------------------

function SourcesSection({ p, update }: { p: Project; update: Update }) {
  const row = (key: 'images' | 'icons', title: string) => {
    const r = p.sources[key]
    const set = (patch: Partial<typeof r>) =>
      update((x) => ({ ...x, sources: { ...x.sources, [key]: { ...x.sources[key], ...patch } } }))
    return (
      <fieldset className="bb-font">
        <legend className="bb-color__legend">{title}</legend>
        <Text label="Adı" value={r.name} maxLength={60} placeholder="Yoxdursa: yoxdur" onChange={(v) => set({ name: v })} />
        <Text label="Mənbə (link)" value={r.link} maxLength={120} onChange={(v) => set({ link: v })} />
        <Text label="Lisenziya" value={r.license} maxLength={60} onChange={(v) => set({ license: v })} />
      </fieldset>
    )
  }
  const ai = p.sources.ai
  const setAi = (patch: Partial<typeof ai>) =>
    update((x) => ({ ...x, sources: { ...x.sources, ai: { ...x.sources.ai, ...patch } } }))
  return (
    <div className="bb-grid">
      <p className="bb-note bb-wide">Şriftlər cədvələ «Şriftlər» bölməsindən özü düşür.</p>
      {row('images', 'Şəkillər')}
      {row('icons', 'İkonlar')}
      <fieldset className="bb-font bb-wide">
        <legend className="bb-color__legend">Süni intellekt alətləri</legend>
        <Text
          label="Alətin adı"
          value={ai.tool}
          maxLength={60}
          placeholder="İstifadə etməmisinizsə: yoxdur"
          onChange={(v) => setAi({ tool: v })}
        />
        <Text
          label="Nə üçün istifadə olunub"
          value={ai.purpose}
          maxLength={140}
          onChange={(v) => setAi({ purpose: v })}
        />
      </fieldset>
    </div>
  )
}

// ---- 9. Send -------------------------------------------------------------------------------------------------------

function SendSection({
  p,
  update,
  missing,
  accepting,
  busy,
  notice,
  onJump,
  onParticipate,
  onDownload,
  onStartOver,
}: {
  p: Project
  update: Update
  missing: ReturnType<typeof missingItems>
  accepting: boolean
  busy: Busy
  notice: Notice
  onJump: (section: SectionId) => void
  onParticipate: () => void
  onDownload: () => void
  onStartOver: () => void
}) {
  const ready = missing.length === 0
  return (
    <div className="bb-grid">
      <Text
        label="İşin adı"
        wide
        value={p.title}
        maxLength={150}
        hint="İştirak formasında işiniz bu adla görünəcək."
        onChange={(v) => update((x) => ({ ...x, title: v }))}
      />

      {ready ? (
        <div className="alert alert--success bb-wide">
          <strong>Hər şey hazırdır.</strong>
          <span>
            «İştirak et» PDF-i, loqonu və üz qabığını hazırlayıb iştirak formasına əlavə edir. Formada qalan sahələri
            (komanda, qeyd) özünüz doldurursunuz.
          </span>
        </div>
      ) : (
        <div className="bb-missing bb-wide">
          <p className="field__label">Göndərmək üçün qalanlar:</p>
          <ul role="list" className="bb-missing__list">
            {missing.map((m) => (
              <li key={m.text}>
                <button type="button" className="bb-missing__link" onClick={() => onJump(m.section)}>
                  {m.text}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {notice && (
        <div className={`alert${notice.tone === 'error' ? '' : ` alert--${notice.tone}`} bb-wide`} role="alert">
          {notice.text}
        </div>
      )}

      {busy && (
        <div className="bb-progress bb-wide" role="status">
          <span>
            {busy.label}…{' '}
            <span className="tabular">
              {Math.min(busy.done, busy.total)} / {busy.total}
            </span>
          </span>
          <progress max={busy.total} value={busy.done} />
        </div>
      )}

      <div className="bb-actions bb-wide">
        {accepting ? (
          <button
            type="button"
            className="btn btn--primary btn--lg"
            disabled={!ready || busy !== null}
            onClick={onParticipate}
          >
            Bu brendbookla iştirak et
          </button>
        ) : (
          <p className="bb-note">Müsabiqəyə iş qəbulu bağlıdır: PDF-i yalnız yükləyə bilərsiniz.</p>
        )}
        <button type="button" className="btn btn--lg" disabled={busy !== null} onClick={onDownload}>
          PDF-i yüklə
        </button>
      </div>

      <p className="bb-note bb-wide">
        İş yalnız bu brauzerdə saxlanılır: başqa kompüterdə və ya telefonda görünmür.{' '}
        <button type="button" className="bb-linkish" onClick={onStartOver}>
          Hamısını silib yenidən başla
        </button>
      </p>
    </div>
  )
}
