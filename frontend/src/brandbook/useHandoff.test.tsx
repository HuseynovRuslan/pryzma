import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Submission } from '../api/types'
import { handoffMessage, useBrandbookHandoff } from './useHandoff'

const mocks = vi.hoisted(() => ({ take: vi.fn(), upload: vi.fn() }))
vi.mock('./storage', () => ({ takeHandoff: mocks.take }))
vi.mock('../api/endpoints', () => ({ submissionsApi: { upload: mocks.upload } }))

const files = (accept: string[]) => ({
  maxFiles: 1,
  maxFileSizeBytes: 10 * 1024 * 1024,
  accept: accept.map((key) => ({ key, label: key.toUpperCase(), mimeType: '', extensions: key === 'jpeg' ? ['.jpg', '.jpeg'] : [`.${key}`] })),
})

const draft = (over: Partial<Submission> = {}): Submission =>
  ({
    id: 41,
    status: 'Draft',
    competition: { slug: 'bildircin-brendbook' },
    answers: { title: 'Öz adım', idea: null, colors: null, fonts: null },
    files: [],
    fields: [
      { key: 'title', label: 'İşin adı', fieldType: 'ShortText', maxLength: 150 },
      { key: 'idea', label: 'Brend ideyası', fieldType: 'LongText' },
      { key: 'colors', label: 'Rəng kodları', fieldType: 'ShortText', maxLength: 200 },
      { key: 'fonts', label: 'Şriftlər', fieldType: 'ShortText', maxLength: 150 },
      { key: 'brandbook', label: 'Brendbook', fieldType: 'File', files: files(['pdf']) },
      { key: 'logo', label: 'Loqo', fieldType: 'File', files: files(['png']) },
      { key: 'cover', label: 'Üz qabığı', fieldType: 'File', files: files(['png', 'jpeg']) },
    ],
    ...over,
  }) as unknown as Submission

const handoff = () => ({
  answers: { title: 'Builder adı', idea: 'İdeya', colors: '#C0392B, #F6E7CF', fonts: 'Archivo' },
  files: {
    brandbook: new File(['%PDF-1.4'], 'brendbook.pdf', { type: 'application/pdf' }),
    logo: new File(['png'], 'loqo.png', { type: 'image/png' }),
    cover: new File(['jpg'], 'uz-qabigi.jpg', { type: 'image/jpeg' }),
  },
  createdAt: Date.now(),
})

function Probe({ sub, change, onUploaded }: { sub: Submission; change: () => void; onUploaded: () => void }) {
  const message = handoffMessage(useBrandbookHandoff(sub, change, onUploaded))
  return <p data-testid="msg">{message?.text ?? ''}</p>
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.upload.mockImplementation((_id: number, fieldKey: string) => ({
    promise: Promise.resolve({ id: Math.random(), fieldKey }),
    abort: () => undefined,
  }))
})

describe('the builder hand-off on the participation form', () => {
  it('fills only the empty fields and uploads the three files into the draft', async () => {
    mocks.take.mockResolvedValue(handoff())
    const change = vi.fn()
    const onUploaded = vi.fn()
    render(<Probe sub={draft()} change={change} onUploaded={onUploaded} />)

    await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(3))
    expect(mocks.take).toHaveBeenCalledWith('bildircin-brendbook')
    // The participant's own title stays; the empty ones are filled.
    expect(change.mock.calls.map(([key]) => key)).toEqual(['idea', 'colors', 'fonts'])
    expect(mocks.upload.mock.calls.map(([id, key]) => [id, key])).toEqual([
      [41, 'brandbook'],
      [41, 'logo'],
      [41, 'cover'],
    ])
    expect(screen.getByTestId('msg')).toHaveTextContent('qaralamaya əlavə olundu')
  })

  it('leaves a field that already has a file alone', async () => {
    mocks.take.mockResolvedValue(handoff())
    const sub = draft({ files: [{ id: 1, fieldKey: 'logo' }] as Submission['files'] })
    render(<Probe sub={sub} change={vi.fn()} onUploaded={vi.fn()} />)
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(2))
    expect(mocks.upload.mock.calls.map(([, key]) => key)).toEqual(['brandbook', 'cover'])
  })

  it('says so when an upload fails', async () => {
    mocks.take.mockResolvedValue(handoff())
    mocks.upload.mockImplementation(() => ({ promise: Promise.reject(new Error('x')), abort: () => undefined }))
    render(<Probe sub={draft()} change={vi.fn()} onUploaded={vi.fn()} />)
    await waitFor(() => expect(screen.getByTestId('msg')).toHaveTextContent('bəzi fayllar yüklənmədi'))
  })

  it('does nothing without a hand-off, and nothing for a work already sent', async () => {
    mocks.take.mockResolvedValue(null)
    const change = vi.fn()
    render(<Probe sub={draft()} change={change} onUploaded={vi.fn()} />)
    await waitFor(() => expect(mocks.take).toHaveBeenCalled())
    expect(change).not.toHaveBeenCalled()
    expect(screen.getByTestId('msg')).toHaveTextContent('')

    mocks.take.mockClear()
    render(<Probe sub={draft({ status: 'Submitted' })} change={change} onUploaded={vi.fn()} />)
    expect(mocks.take).not.toHaveBeenCalled()
  })
})
