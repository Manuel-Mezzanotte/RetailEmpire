// Il cielo a una certa ora: dietro le ore del salto (SC-136), e dietro il cartello quando si è aperti.

interface Hour {
  /** Fino a che minuto della giornata vale. */
  readonly until: number
  readonly sky: string
  /** Di notte si scrive in bianco. */
  readonly dark?: boolean
  /** Il sole: quanto è largo e di che colore. `low`: sta sorgendo, o tramontando. Senza, c'è la luna. */
  readonly sun?: { readonly size: number; readonly color: string; readonly low?: boolean }
}
const NIGHT = { sky: 'linear-gradient(#1d2b57, #4a4c86 55%, #8a6a94)', dark: true }
const TWILIGHT = { sky: 'linear-gradient(#6f8fc7, #f3b38f 70%, #ffd9a0)', sun: { size: 30, color: '#ff9d4d', low: true } }
const EARLY = { sky: 'linear-gradient(#84b4e2, #ffdcae 80%)', sun: { size: 27, color: '#ffbf4f' } }
const DAY = { sky: 'linear-gradient(#58adec, #c5e6fa)', sun: { size: 26, color: '#ffd23f' } }
const HOURS: readonly Hour[] = [
  { until: 360, ...NIGHT }, { until: 435, ...TWILIGHT }, { until: 465, ...EARLY }, { until: 1_110, ...DAY }, { until: 1_155, ...EARLY }, { until: 1_230, ...TWILIGHT }, { until: 1_440, ...NIGHT },
]
const NOON = 750

const at = (minute: number): Hour => HOURS.find(({ until }) => minute < until) ?? HOURS[0]
export const isDark = (minute: number): boolean => at(minute).dark ?? false

/** `minute`: i minuti dalle 00:00. Riempie il suo riquadro; il sole è a destra, più alto verso mezzogiorno. */
export function Sky({ minute }: { readonly minute: number }) {
  const { sky, sun } = at(minute)
  return (
    <span aria-hidden className="absolute inset-0" style={{ background: sky }}>
      {sun
        ? <span className="absolute right-2.25 rounded-full" style={{ width: sun.size, height: sun.size, background: sun.color, ...(sun.low ? { bottom: -13 } : { top: 4 + Math.abs(minute - NOON) / 26, boxShadow: '0 0 16px #ffe58a' }) }} />
        : <span className="absolute top-2.25 right-3.25 size-4.25 rounded-full shadow-[inset_-6px_-2px_0_1px_#f4ecc8]" />}
    </span>
  )
}
