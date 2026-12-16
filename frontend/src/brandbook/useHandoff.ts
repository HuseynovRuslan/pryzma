/**
 * The participation form's side of the online builder: when a draft opens and the builder left files for this
 * competition, it fills in the empty text fields and uploads the files into the draft — so a participant who
 * finished the brandbook online does not download and pick the same three files again.
 *
 * Only empty fields and fields without a file are touched; whatever the participant already put in stays.
 */
import { useEffect, useRef, useState } from 'react'
import { submissionsApi } from '../api/endpoints'
import type { Submission, SubmissionFile } from '../api/types'
import { fileError, isEmpty } from '../lib/formRules'
import { takeHandoff } from './storage'

export type HandoffState =
  | { phase: 'none' }
  | { phase: 'uploading'; total: number }
  | { phase: 'done'; filled: number; uploaded: number; failed: number }

export function useBrandbookHandoff(
  initial: Submission,
  change: (key: string, value: string) => void,
  onUploaded: (file: SubmissionFile) => void,
): HandoffState {
  const [state, setState] = useState<HandoffState>({ phase: 'none' })
  const started = useRef(false)
  // The callbacks change every render; the effect below runs once, so it reads them through a ref.
  const latest = useRef({ change, onUploaded })
  useEffect(() => {
    latest.current = { change, onUploaded }
  })

  useEffect(() => {
    if (started.current || initial.status !== 'Draft') return
    started.current = true
    void (async () => {
      const handoff = await takeHandoff(initial.competition.slug)
      if (!handoff) return

      let filled = 0
      for (const [key, value] of Object.entries(handoff.answers)) {
        const field = initial.fields.find((f) => f.key === key && f.fieldType !== 'File')
        if (!field || !value.trim() || !isEmpty(initial.answers[key])) continue
        latest.current.change(key, field.maxLength ? value.slice(0, field.maxLength) : value)
        filled++
      }

      const uploads = Object.entries(handoff.files).filter(([key, file]) => {
        const field = initial.fields.find((f) => f.key === key && f.fieldType === 'File')
        return (
          field?.files &&
          !initial.files.some((x) => x.fieldKey === key) &&
          !fileError(file, field.files, 0)
        )
      })
      if (uploads.length) setState({ phase: 'uploading', total: uploads.length })
      const results = await Promise.allSettled(
        uploads.map(async ([key, file]) => {
          const saved = await submissionsApi.upload(initial.id, key, file, () => undefined).promise
          latest.current.onUploaded(saved)
        }),
      )
      const uploaded = results.filter((r) => r.status === 'fulfilled').length
      const failed = results.length - uploaded
      if (filled || results.length) setState({ phase: 'done', filled, uploaded, failed })
    })()
  }, [initial])

  return state
}

/** What the participant is told about it, above the form. */
export function handoffMessage(state: HandoffState): { tone: 'info' | 'success' | 'error'; text: string } | null {
  if (state.phase === 'uploading') return { tone: 'info', text: 'Onlayn şablondan fayllar qaralamaya yüklənir…' }
  if (state.phase !== 'done') return null
  if (state.failed)
    return {
      tone: 'error',
      text:
        'Onlayn şablondakı bəzi fayllar yüklənmədi. «Fayllar» addımında özünüz əlavə edin: PDF-i şablon səhifəsindən ' +
        'yenidən yükləyə bilərsiniz.',
    }
  return {
    tone: 'success',
    text:
      'Onlayn şablondan məlumatlar dolduruldu' +
      (state.uploaded ? ', brendbook PDF-i, loqo və üz qabığı qaralamaya əlavə olundu' : '') +
      '. Yoxlayın, qalan sahələri tamamlayın və davam edin.',
  }
}
