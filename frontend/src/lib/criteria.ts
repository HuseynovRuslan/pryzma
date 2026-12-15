/**
 * Reads a scored criteria list out of the judging text an admin typed, so it can be set as a table instead of as
 * similar lines. Presentation only, like the prize places: the text itself is never changed, and anything that is not
 * such a list stays the paragraph it was written as.
 *
 * A criterion line looks like "Sistemlilik — Loqo, rəng və şrift uyğundurmu? — 25 bal": a name, a dash, the
 * question, a dash, the points. A paragraph becomes a table only when every one of its lines is such a line — so
 * text that merely mentions points somewhere, or criteria written without points, reads exactly as it did.
 */
export interface Criterion {
  name: string
  question: string
  points: number
}

export type CriteriaPart = { kind: 'text'; text: string } | { kind: 'table'; rows: Criterion[] }

const CRITERION = /^(.+?)\s+[—–]\s+(.+?)\s+[—–]\s+(\d{1,3})\s*bal$/i

export function parseCriteria(text: string): CriteriaPart[] {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block): CriteriaPart => {
      const lines = block.split('\n').map((line) => line.trim())
      const rows = lines.map((line) => line.match(CRITERION))
      if (rows.every((m) => m !== null)) {
        return {
          kind: 'table',
          rows: rows.map((m) => ({ name: m![1].trim(), question: m![2].trim(), points: Number(m![3]) })),
        }
      }
      return { kind: 'text', text: block }
    })
}
