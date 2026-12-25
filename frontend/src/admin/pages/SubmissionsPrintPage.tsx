import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageError, PageLoading } from '../../components/PageState'
import { useApi } from '../../lib/useApi'
import { useTitle } from '../../lib/useTitle'
import { RequireAdmin } from '../AdminLayout'
import {
  adminApi,
  type AdminPrint,
  type AdminPrintExtra,
  type AdminPrintItem,
  type AdminPrintPrivateFiles,
  type SubmissionFilters,
} from '../api'
import { bakuDayEnd, bakuDayStart } from '../lib'
import { BLIND_INSTRUCTION, chunk, CRITERIA, excerpt, PRINT_FILTER_KEYS, printHref, type PrintLayout } from '../print'
import { PdfBadge } from '../PdfBadge'
import { materialPages, useMaterial, usePictures, usePrintPictures, type MaterialPage, type Picture } from '../printPictures'
import './print.css'

/**
 * The list's selection on paper: four works per A4 page — the jury's sheets — or one, the detailed PDF. Management
 * reads it, marks it and passes it round: reference, title, nomination, picture, public description, the author's
 * name (an internal document — shown unless the admin unticks it, owner, 7 October 2026), and the jury's marks, each
 * of 10, with their sum and a note: the competition's own published criteria where they are a plain list, else the
 * usual three (İdeya, Vizual / icra, Mövzuya uyğunluq). Never a vote count or a public rank; contact and registration
 * data are not in the answer at all (AdminPrintDto).
 *
 * For one competition the admin may add more of the form to the sheet ("Vərəqdə göstər"): any written answer —
 * materials, dimensions — and, one work to a page, up to three further pictures. Nothing is added unless ticked, and
 * ticking publishes nothing.
 *
 * With `finalists=1` it prints the competition's frozen finalists only (D13): the jury's package. A work with a PDF
 * says "PDF · N səhifə" and, for two or more pages, shows its second page — the first is often only a cover (owner,
 * 7 October 2026). The whole material — every picture and every page of every PDF — follows the cards only when the
 * admin asks for it (`material=1`): the default print stays compact, and the full material is one click away on
 * screen ("Tam materiala bax": the work's admin page, where the PDF opens for admins only).
 *
 * Each sheet on screen is exactly one printed page, so what is seen is what prints: the browser's print dialog (and
 * its "Save as PDF") gets A4 pages with no margins of its own and nothing of the admin around them.
 */

/** Description sizes tried on a full page, largest first (pt). A long one also goes into two columns. */
const TEXT_SIZES = [10.5, 10, 9.5, 9, 8.5, 8, 7.5, 7]
const TWO_COLUMNS_FROM = 900

/** Longer side of a further picture in print, px: three share a sheet's width, and there may be hundreds. */
const MORE_PICTURE_PX = 900

const NO_DETAILS: AdminPrintExtra['details'] = []

/**
 * Outside the admin layout on purpose — no sidebar, no top bar, on screen or on paper — but behind the same gate:
 * the page shows nothing to anybody who is not an admin, and the server checks the role on every request anyway.
 */
export default function SubmissionsPrintPage() {
  return (
    <RequireAdmin>
      <PrintView />
    </RequireAdmin>
  )
}

function PrintView() {
  const [params, setParams] = useSearchParams()
  // The choices answer at once; the address follows, so a reload or a shared link opens the same view.
  // Four to a page unless the address asks for one: the jury's sheets are the common print.
  const [layout, setLayout] = useState<PrintLayout>(params.get('layout') === '1' ? 1 : 4)
  const [withAuthor, setWithAuthor] = useState(params.get('author') !== '0')
  const finalists = params.get('finalists') === '1'
  const [withMaterial, setWithMaterial] = useState(params.get('material') === '1')
  const [withMarks, setWithMarks] = useState(params.get('marks') === '1')
  const [fieldIds, setFieldIds] = useState<number[]>(() => (params.get('fields') ?? '').split(',').map(Number).filter((n) => n > 0))
  const [withMore, setWithMore] = useState(params.get('pictures') === '1')
  // Further pictures have room on a full page only.
  const morePictures = withMore && layout === 1
  const chosen = fieldIds.join(',')

  const filters: SubmissionFilters = Object.fromEntries(PRINT_FILTER_KEYS.map((k) => [k, params.get(k) ?? undefined]))
  const filterKey = PRINT_FILTER_KEYS.map((k) => `${k}=${params.get(k) ?? ''}`).join('&')
  const state = useApi(
    (signal) =>
      adminApi.printSubmissions(
        {
          ...filters,
          from: filters.from ? bakuDayStart(filters.from) : undefined,
          to: filters.to ? bakuDayEnd(filters.to) : undefined,
          fields: chosen || undefined,
          morePictures: morePictures ? 'true' : undefined,
        },
        withAuthor,
        signal,
        finalists,
      ),
    [filterKey, withAuthor, finalists, chosen, morePictures],
  )

  // The last answer stays on the page while the next one (with or without names) is on its way.
  const [shown, setShown] = useState<AdminPrint | null>(null)
  useEffect(() => {
    if (state.status === 'success') setShown(state.data)
  }, [state.status, state.data])

  const title = `${shown?.competitionTitle ?? 'Təkliflər'}${finalists ? ' — münsif paketi (Top 10)' : ''}`
  // The document's title is the PDF's default file name.
  useTitle(`${title} — çap (${layout === 1 ? '1 iş' : '4 iş'} / səhifə)`)

  const items = shown?.items
  const picture = usePictures(items)
  const appendix = useMemo(() => (withMaterial && items ? materialPages(items) : undefined), [withMaterial, items])
  const page = useMaterial(appendix)
  const extras = useMemo(() => new Map(shown?.extras?.map((e) => [e.id, e])), [shown])
  // Each further picture as a job of its own: the same work, another file.
  const moreJobs = useMemo(
    () => (morePictures ? items?.flatMap((i) => (extras.get(i.id)?.pictures ?? []).map((image) => ({ ...i, image }))) : undefined),
    [morePictures, items, extras],
  )
  const morePicture = usePrintPictures(moreJobs, MORE_PICTURE_PX)

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  if (!shown) {
    if (state.status === 'error') return <PageError error={state.error} onRetry={state.retry} />
    return <PageLoading label="Çap üçün hazırlanır" />
  }

  const withImage = shown.items.filter((i) => i.image)
  const extra = appendix ?? []
  const more = moreJobs ?? []
  const pictures = [...withImage.map(picture), ...extra.map(page), ...more.map(morePicture)]
  const settled = pictures.filter((p) => p !== undefined).length
  const failed = pictures.filter((p) => p === 'failed').length
  const expected = pictures.length
  const ready = settled === expected
  // A box for the jury's votes, unless the admin asks for marks. The finalists' package is always marked: its sums are
  // entered in the competition's final by the same criteria.
  const criteria = !finalists && !withMarks ? null : shown.criteria?.length ? shown.criteria : CRITERIA
  const choices = finalists ? [] : (shown.fields ?? [])
  const sheets = layout === 1 ? shown.items.map((i) => [i]) : chunk(shown.items, 4)
  // The appendix follows the cards, numbered on from them.
  const total = sheets.length + extra.length
  // Back to where the print was opened: the competition's final, or the list as it was left (the same filters).
  const backQuery = printHref(params).split('?')[1]
  const back =
    finalists && filters.competitionId
      ? `/admin/competitions/${filters.competitionId}?tab=final`
      : `/admin/submissions${backQuery ? `?${backQuery}` : ''}`

  return (
    <div className="pr">
      <div className="pr-bar">
        <div className="pr-bar__row">
          <div className="pr-bar__text">
            <p className="pr-bar__eyebrow">{finalists ? 'Final · münsiflər üçün' : 'Çap / PDF'}</p>
            <h1 className="pr-bar__title">{title}</h1>
            <p className="pr-bar__meta">
              <span className="tabular">{shown.items.length}</span> iş · <span className="tabular">{total}</span> səhifə
              (A4){extra.length > 0 && <> — o cümlədən material əlavəsi: {extra.length}</>}
            </p>
          </div>
          <div className="pr-bar__actions">
            <button type="button" className="btn btn--primary" onClick={() => window.print()} disabled={!ready}>
              Çap et
            </button>
            <Link to={back} className="btn">
              Geri
            </Link>
          </div>
        </div>

        <div className="pr-bar__row pr-bar__row--options">
          <fieldset className="pr-layout">
            <legend className="pr-layout__legend">Səhifə düzümü</legend>
            <label className="pr-radio">
              <input
                type="radio"
                name="layout"
                checked={layout === 4}
                onChange={() => {
                  setLayout(4)
                  set({ layout: null })
                }}
              />
              4 iş / səhifə (münsif vərəqi)
            </label>
            <label className="pr-radio">
              <input
                type="radio"
                name="layout"
                checked={layout === 1}
                onChange={() => {
                  setLayout(1)
                  set({ layout: '1' })
                }}
              />
              1 iş / səhifə (ətraflı PDF)
            </label>
          </fieldset>
          <label className="pr-check">
            <input
              type="checkbox"
              checked={withAuthor}
              onChange={(e) => {
                setWithAuthor(e.target.checked)
                set({ author: e.target.checked ? null : '0' })
              }}
            />
            Müəllif adını göstər
          </label>
          <label className="pr-check">
            <input
              type="checkbox"
              checked={withMaterial}
              onChange={(e) => {
                setWithMaterial(e.target.checked)
                set({ material: e.target.checked ? '1' : null })
              }}
            />
            PDF-lərin bütün səhifələrini əlavə et
          </label>
          {!finalists && (
            <label className="pr-check">
              <input
                type="checkbox"
                checked={withMarks}
                onChange={(e) => {
                  setWithMarks(e.target.checked)
                  set({ marks: e.target.checked ? '1' : null })
                }}
              />
              Meyarlar üzrə bal xanaları
            </label>
          )}
        </div>

        {!finalists && shown.fields && shown.competitionTitle !== null && (
          <fieldset className="pr-layout">
            <legend className="pr-layout__legend">Vərəqdə göstər</legend>
            {choices.map((f) => (
              <label key={f.id} className="pr-check">
                <input
                  type="checkbox"
                  checked={fieldIds.includes(f.id)}
                  onChange={(e) => {
                    const next = e.target.checked ? [...fieldIds, f.id] : fieldIds.filter((id) => id !== f.id)
                    setFieldIds(next)
                    set({ fields: next.join(',') || null })
                  }}
                />
                {f.label}
              </label>
            ))}
            <label className="pr-check">
              <input
                type="checkbox"
                checked={morePictures}
                disabled={layout !== 1}
                onChange={(e) => {
                  setWithMore(e.target.checked)
                  set({ pictures: e.target.checked ? '1' : null })
                }}
              />
              Digər şəkillər (1 iş / səhifə)
            </label>
          </fieldset>
        )}

        <p className="pr-bar__status" role="status">
          {ready
            ? failed > 0
              ? `Hazırdır. ${failed} şəkil yüklənmədi — o səhifələrdə yeri boş qalacaq.`
              : expected === 0 && shown.items.length > 0
                ? 'Hazırdır. Bu seçimdə çap ediləcək şəkil yoxdur.'
                : 'Hazırdır. Bütün şəkillər yükləndi.'
            : `Şəkillər yüklənir: ${settled} / ${expected}`}
        </p>
        {shown.privateFiles?.map((p) => (
          <PrivateFilesNote key={p.competitionId} p={p} printed={!finalists} named={shown.competitionTitle === null} />
        ))}
        {shown.total > shown.items.length && (
          <p className="pr-bar__warn" role="alert">
            Seçimdə {shown.total} iş var; ilk {shown.items.length} iş göstərilir. Hamısını çap etmək üçün filtrlərlə
            seçimi daraldın.
          </p>
        )}
        {!finalists && withAuthor && (
          <p className="pr-bar__hint">Münsiflər müəllifi bilməməlidirsə, çapdan əvvəl “Müəllif adını göstər”i söndürün.</p>
        )}
        {!finalists && (chosen || morePictures) && (
          <p className="pr-bar__hint">“Vərəqdə göstər”də seçilənlər yalnız bu çapa əlavə olunur, saytda heç nə dəyişmir.</p>
        )}
        {finalists ? (
          <p className="pr-bar__hint">
            Yalnız təsdiqlənmiş finalçılar, nömrə sırası ilə. Səs sayı və xalq sıralaması vərəqdə yoxdur.
          </p>
        ) : (
          !filters.status && (
            <p className="pr-bar__hint">Rədd edilmiş və geri çəkilmiş işlər daxil deyil (statusu siyahıda seçməklə çap etmək olar).</p>
          )
        )}
        <p className="pr-bar__hint">PDF üçün çap pəncərəsində “PDF kimi saxla”nı seçin; kağız A4, miqyas 100%.</p>
      </div>

      {shown.items.length === 0 ? (
        <p className="pr-empty">Bu seçimdə çap ediləcək iş yoxdur.</p>
      ) : (
        <div className="pr-pages" data-layout={layout}>
          {sheets.map((group, i) =>
            layout === 1 ? (
              <FullPage
                key={group[0].id}
                item={group[0]}
                picture={picture(group[0])}
                competition={shown.competitionTitle}
                page={i + 1}
                pages={total}
                juror={finalists}
                criteria={criteria}
                details={extras.get(group[0].id)?.details ?? NO_DETAILS}
                more={more.filter((j) => j.id === group[0].id).map(morePicture)}
              />
            ) : (
              <section key={group[0].id} className="pr-sheet pr-sheet--four" aria-label={`Səhifə ${i + 1}`}>
                <SheetHead competition={shown.competitionTitle} juror={finalists} />
                <div className="pr-grid">
                  {group.map((item) => (
                    <Card
                      key={item.id}
                      item={item}
                      picture={picture(item)}
                      criteria={criteria}
                      details={extras.get(item.id)?.details ?? NO_DETAILS}
                    />
                  ))}
                </div>
                <SheetFoot page={i + 1} pages={total} />
              </section>
            ),
          )}
          {extra.map((p, k) => (
            <AppendixPage
              key={`${p.item.id}-${p.m.fileId}-${p.m.page}`}
              p={p}
              picture={page(p)}
              competition={shown.competitionTitle}
              page={sheets.length + k + 1}
              pages={total}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * The works whose files are in a field that is not public. The admin's own print shows their picture and says that the
 * site does not; the jury's package leaves it out, and says how to change that.
 */
function PrivateFilesNote({ p, printed, named }: { p: AdminPrintPrivateFiles; printed: boolean; named: boolean }) {
  const fields = `${p.fields.map((f) => `“${f}”`).join(', ')} ${p.fields.length > 1 ? 'sahələri' : 'sahəsi'}`
  const competition = named ? ` (${p.competition})` : ''
  if (printed)
    return (
      <p className="pr-bar__hint">
        {p.works} işin yalnız əsas şəkli çap olunur: {fields} ictimai işarələnməyib{competition}. Bu şəkillər saytda görünmür.
      </p>
    )
  return (
    <p className="pr-bar__warn" role="alert">
      {p.works} işin şəkli çap olunmur: {fields} ictimai işarələnməyib{competition}. Şəkillərin çıxması üçün{' '}
      <Link to={`/admin/competitions/${p.competitionId}?tab=form`}>təqdimat formasında</Link> həmin sahədə “Nəticələr dərc
      olunandan sonra qalereyada göstər”i seçin — fayllar səsvermə açılanda və nəticədən sonra saytda da görünəcək.
    </p>
  )
}

// ---- one work per page ----------------------------------------------------------------------------------------

function FullPage({
  item,
  picture,
  competition,
  page,
  pages,
  juror,
  criteria,
  details,
  more,
}: {
  item: AdminPrintItem
  picture: Picture | undefined
  competition: string | null
  page: number
  pages: number
  juror: boolean
  /** Null: the jury votes on this sheet instead of marking it. */
  criteria: readonly string[] | null
  details: AdminPrintExtra['details']
  more: (Picture | undefined)[]
}) {
  const sheet = useRef<HTMLElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [tooLong, setTooLong] = useState(false)

  // The description and the chosen answers are set in the largest size at which the whole page fits on one A4 sheet. The picture takes
  // whatever height is left (down to a minimum), so only the text can push the page over; when not even the
  // smallest size fits, the page is allowed to run on rather than cut anything off, and the screen says so.
  useLayoutEffect(() => {
    const el = sheet.current
    const body = text.current
    if (!el || !body) return
    const fits = () => el.scrollHeight <= el.clientHeight + 1
    const measure = () => {
      // Always against one sheet: a page already let run on has no height of its own, and anything "fits" it.
      el.classList.remove('pr-sheet--long')
      const length = (item.concept?.length ?? 0) + details.reduce((n, d) => n + d.value.length, 0)
      body.style.columnCount = length >= TWO_COLUMNS_FROM ? '2' : '1'
      for (const size of TEXT_SIZES) {
        body.style.fontSize = `${size}pt`
        if (fits()) {
          setTooLong(false)
          return
        }
      }
      el.classList.add('pr-sheet--long')
      setTooLong(true)
    }
    measure()
    let alive = true
    void document.fonts?.ready.then(() => {
      if (alive) measure()
    })
    return () => {
      alive = false
    }
  }, [item.concept, item.title, item.author, item.facts, details, more.length, criteria])

  return (
    <section
      ref={sheet}
      className={`pr-sheet pr-sheet--one${tooLong ? ' pr-sheet--long' : ''}`}
      aria-label={`Səhifə ${page}: ${item.reference ?? item.title}`}
    >
      <SheetHead competition={competition} reference={item.reference} juror={juror} />
      <h2 className="pr-title">{item.title}</h2>
      <Meta item={item} />
      <PdfBadge item={item} />
      <FullMaterialLink item={item} />
      <Figure item={item} picture={picture} />
      {more.length > 0 && (
        <div className="pr-more">
          {more.map((p, i) => (
            <figure key={i} className="pr-more__figure">
              {p === undefined || p === 'failed' ? (
                <span className="pr-figure__none">{p ? 'Şəkil yüklənmədi' : 'Şəkil yüklənir…'}</span>
              ) : (
                <img className="pr-figure__img" src={p.url} alt={`${item.reference ?? ''} — digər şəkil ${i + 1}`} />
              )}
            </figure>
          ))}
        </div>
      )}
      {(item.concept || details.length > 0) && (
        <div className="pr-concept">
          {item.concept && item.conceptLabel && <p className="pr-concept__label">{item.conceptLabel}</p>}
          <div ref={text} className="pr-concept__text">
            {item.concept}
            {details.map((d, i) => (
              <p key={i} className="pr-detail">
                <strong>{d.label}:</strong> {d.value}
              </p>
            ))}
          </div>
        </div>
      )}
      <div className="pr-eval">
        {criteria ? <Marks criteria={criteria} /> : <Votes />}
        <p className="pr-eval__note">Qeyd:</p>
        <span className="pr-eval__line" aria-hidden="true" />
        <span className="pr-eval__line" aria-hidden="true" />
      </div>
      <SheetFoot page={page} pages={pages} reference={item.reference} />
      {tooLong && (
        <p className="pr-sheet__warn" role="note">
          Bu işin mətni bir səhifəyə sığmadı — çapda növbəti səhifəyə keçəcək.
        </p>
      )}
    </section>
  )
}

// ---- four works per page --------------------------------------------------------------------------------------

function Card({
  item,
  picture,
  criteria,
  details,
}: {
  item: AdminPrintItem
  picture: Picture | undefined
  criteria: readonly string[] | null
  details: AdminPrintExtra['details']
}) {
  // A card has room for a few lines: with answers beside it the description is cut shorter, and many answers share it.
  const lines = details.length > 2 ? 1 : 2
  return (
    <article className={`pr-card${details.length > 0 ? ' pr-card--details' : ''}`} aria-label={item.reference ?? item.title}>
      <p className="pr-card__ref tabular">
        {item.reference ?? '—'}
        <PdfBadge item={item} />
        <FullMaterialLink item={item} />
      </p>
      <h2 className="pr-card__title">{item.title}</h2>
      <Meta item={item} />
      <Figure item={item} picture={picture} />
      {item.concept && <p className="pr-card__concept">{excerpt(item.concept)}</p>}
      {details.length > 0 && (
        <div className="pr-card__details" data-lines={lines}>
          {details.map((d, i) => (
            <p key={i} className="pr-card__detail">
              <strong>{d.label}:</strong> {excerpt(d.value, lines * 75)}
            </p>
          ))}
        </div>
      )}
      <div className="pr-card__eval">
        {criteria ? <Marks criteria={criteria} /> : <Votes />}
        <p className="pr-card__note">
          Qeyd: <span className="pr-eval__rest" aria-hidden="true" />
        </p>
      </div>
    </article>
  )
}

// ---- shared parts ---------------------------------------------------------------------------------------------

/**
 * "Tam materiala bax", on screen only: the work's admin page, where every file opens for admins — the PDF itself never
 * leaves the admin's own session. A printed sheet has no use for a link.
 */
function FullMaterialLink({ item }: { item: AdminPrintItem }) {
  if (item.pdfPages === 0) return null
  return (
    <a className="pr-screen-only pr-material-link" href={`/admin/submissions/${item.id}`} target="_blank" rel="noreferrer">
      Tam materiala bax
    </a>
  )
}

// ---- the appendix: the whole material, one page each ---------------------------------------------------------

function AppendixPage({
  p,
  picture,
  competition,
  page,
  pages,
}: {
  p: MaterialPage
  picture: Picture | undefined
  competition: string | null
  page: number
  pages: number
}) {
  const { item, m, index, count } = p
  const what = m.kind === 'pdf' ? `PDF, səhifə ${m.page} / ${m.pages}` : 'şəkil'
  return (
    <section className="pr-sheet pr-sheet--appendix" aria-label={`Səhifə ${page}: ${item.reference ?? item.title}, material ${index} / ${count}`}>
      <SheetHead competition={competition} reference={item.reference} />
      <p className="pr-appendix__title">
        <strong className="tabular">{item.reference ?? '—'}</strong> {item.title}
      </p>
      <p className="pr-appendix__meta">
        Əlavə · material {index} / {count} · {what}
        {item.author && <> · Müəllif: {item.author}</>}
      </p>
      <figure className="pr-figure pr-figure--appendix">
        {picture === undefined ? (
          <span className="pr-figure__none">Şəkil yüklənir…</span>
        ) : picture === 'failed' ? (
          <span className="pr-figure__none">Şəkil yüklənmədi</span>
        ) : (
          <img className="pr-figure__img" src={picture.url} alt={`${item.reference ?? ''} — ${what}`} />
        )}
      </figure>
      <SheetFoot page={page} pages={pages} reference={item.reference} />
    </section>
  )
}

/** The jury's own votes, as an empty box to write in. Never the public's: no count is printed here. */
function Votes() {
  return (
    <div className="pr-votes">
      <p className="pr-votes__label">Münsif səsləri:</p>
      <div className="pr-votes__box" aria-hidden="true" />
    </div>
  )
}

/** The marks, as lines to write on: the criteria and their sum. No vote, no rank — the jury judges blind to them. */
function Marks({ criteria }: { criteria: readonly string[] }) {
  return (
    <dl className="pr-marks">
      {criteria.map((c) => (
        <div key={c} className="pr-marks__row">
          <dt>{c}:</dt>
          <dd>
            <span className="pr-eval__blank" aria-hidden="true" /> / 10
          </dd>
        </div>
      ))}
      <div className="pr-marks__row pr-marks__row--sum">
        <dt>Cəm:</dt>
        <dd>
          <span className="pr-eval__blank" aria-hidden="true" /> / {criteria.length * 10}
        </dd>
      </div>
    </dl>
  )
}

function SheetHead({
  competition,
  reference,
  juror = false,
}: {
  competition: string | null
  reference?: string | null
  /** A line for the juror's name or number: each juror gets their own set of the final's sheets. */
  juror?: boolean
}) {
  return (
    <header className={`pr-head${juror ? ' pr-head--jury' : ''}`}>
      <span className="pr-head__competition">{competition ?? 'Təkliflər'}</span>
      {juror && (
        <span className="pr-head__juror">
          Münsif: <span className="pr-eval__blank" aria-hidden="true" />
        </span>
      )}
      {reference !== undefined && <span className="pr-head__ref tabular">{reference ?? '—'}</span>}
      {/* On every sheet of the jury's set: a page handed round on its own still carries the instruction. */}
      {juror && <p className="pr-head__blind">{BLIND_INSTRUCTION}</p>}
    </header>
  )
}

function SheetFoot({ page, pages, reference }: { page: number; pages: number; reference?: string | null }) {
  return (
    <footer className="pr-foot">
      <span>{reference ?? ''}</span>
      <span className="tabular">
        Səhifə {page} / {pages}
      </span>
    </footer>
  )
}

/** Category, nomination-like public choices and — only when asked for — the author, on one line. */
function Meta({ item }: { item: AdminPrintItem }) {
  const parts = [
    ...(item.category ? [item.category] : []),
    ...item.facts.map((f) => `${f.label}: ${f.value}`),
    ...(item.author ? [`Müəllif: ${item.author}`] : []),
  ]
  if (parts.length === 0) return null
  return <p className="pr-meta">{parts.join(' · ')}</p>
}

function Figure({ item, picture }: { item: AdminPrintItem; picture: Picture | undefined }) {
  return (
    <figure className="pr-figure">
      {!item.image ? (
        <span className="pr-figure__none">Şəkil yoxdur</span>
      ) : picture === undefined ? (
        <span className="pr-figure__none">Şəkil yüklənir…</span>
      ) : picture === 'failed' ? (
        <span className="pr-figure__none">Şəkil yüklənmədi</span>
      ) : (
        <img className="pr-figure__img" src={picture.url} alt={`${item.reference ?? ''} ${item.title}`.trim()} />
      )}
    </figure>
  )
}
