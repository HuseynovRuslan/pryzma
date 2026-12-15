import { describe, expect, it } from 'vitest'
import { parseCriteria } from './criteria'

describe('parseCriteria', () => {
  it('sets a paragraph of "name — question — N bal" lines as a table, keeping the text around it in order', () => {
    const parts = parseCriteria(
      'Qalibi əsasən münsiflər seçir.\n\n' +
        'Sistemlilik — Loqo, rəng və şrift hər yerdə bir-birinə uyğundurmu? — 25 bal\n' +
        'Tətbiq oluna bilmə — 1–2 rəngli ucuz çapda da işləyirmi? — 20 bal\n\n' +
        'Ən yüksək bal alan 3 iş qalib olur.',
    )

    expect(parts).toEqual([
      { kind: 'text', text: 'Qalibi əsasən münsiflər seçir.' },
      {
        kind: 'table',
        rows: [
          { name: 'Sistemlilik', question: 'Loqo, rəng və şrift hər yerdə bir-birinə uyğundurmu?', points: 25 },
          // The en dash inside the question is part of it, not a separator.
          { name: 'Tətbiq oluna bilmə', question: '1–2 rəngli ucuz çapda da işləyirmi?', points: 20 },
        ],
      },
      { kind: 'text', text: 'Ən yüksək bal alan 3 iş qalib olur.' },
    ])
  })

  it('leaves criteria written without points exactly as they were', () => {
    const novxani =
      'Təqdimatlar aşağıdakı meyarlar üzrə dəyərləndirilir:\n\n' +
      'Yerli kimliyə və müsabiqə mövzusuna uyğunluq\nOrijinallıq və yaradıcı yanaşma'
    expect(parseCriteria(novxani).every((part) => part.kind === 'text')).toBe(true)
  })

  it('keeps a paragraph as text when only some of its lines are criteria', () => {
    const parts = parseCriteria('Sistemlilik — Uyğundurmu? — 25 bal\nQalan meyarlar sonra elan olunacaq.')
    expect(parts).toEqual([{ kind: 'text', text: 'Sistemlilik — Uyğundurmu? — 25 bal\nQalan meyarlar sonra elan olunacaq.' }])
  })
})
