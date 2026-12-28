import type { SoundName } from '@/shared/sounds'

/** Un suono di un minuto di negozio: quando, quanto vicino al centro della vista (da 0 a 1000) e da che parte (da −1 a 1). Senza `near` lo chiede la pagina. */
export interface Moment { readonly at: number; readonly name: SoundName; readonly near?: number; readonly side?: number }

/** Chi cammina da un punto all'altro della vista: un passo ogni mezzo secondo, più vicino a metà strada. */
function walk(from: number, seconds: number, near: number, side: readonly [number, number]): Moment[] {
  return Array.from({ length: Math.round(seconds / 0.52) }, (_, i, { length } = { length: Math.round(seconds / 0.52) }) => {
    const t = i / Math.max(1, length - 1)
    return { at: from + i * 0.52, name: 'steps' as const, near: Math.round(near * (0.45 + 0.55 * Math.sin(Math.PI * t))), side: side[0] + (side[1] - side[0]) * t }
  })
}
/** Un cliente intero: entra, gira, prende la merce, passa in cassa e paga. */
function customer(enters: number, near: number, picks: number, cooler: boolean): Moment[] {
  const shelf = enters + 5, till = shelf + picks * 1.4 + 6, side = near / 1000 - 0.6
  return [
    { at: enters, name: 'entranceDoor', near: Math.round(near * 0.4), side: -0.8 }, ...walk(enters + 0.4, 4.2, near, [-0.8, side]),
    ...(cooler ? [{ at: shelf - 0.3, name: 'coolerDoor' as const, near, side }] : []),
    ...Array.from({ length: picks }, (_, i): Moment => ({ at: shelf + 0.4 + i * 1.4, name: 'shelf', near, side })),
    ...walk(shelf + picks * 1.4 + 0.6, 4.4, near, [side, 0.5]),
    ...Array.from({ length: picks }, (_, i): Moment => ({ at: till + i * 1.2, name: 'scanner', near: 720, side: 0.4 })),
    { at: till + picks * 1.2 + 0.9, name: 'sale', near: 720, side: 0.4 }, ...walk(till + picks * 1.2 + 1.8, 3, 500, [0.4, -0.7]),
  ]
}
/** Fra un campanello e l'altro passano almeno venti secondi, come nel gioco (`src/world/noises.ts`). */
const rarely = (moments: readonly Moment[]): Moment[] => {
  let last = -Infinity
  return moments.filter(({ name, at }) => name !== 'entranceDoor' || (at - last >= 20 && (last = at, true)))
}
/** Un minuto di negozio, mescolato come in una giornata vera: apre, entrano sette clienti, arriva il camion, si rifornisce, si chiude. */
export const MINUTE: readonly Moment[] = rarely([
  { at: 0, name: 'shopOpen' as const, near: 1000, side: 0 },
  ...customer(2.5, 850, 2, false), ...customer(9, 600, 3, true), ...customer(15.5, 950, 1, false), ...customer(20, 400, 4, true), ...customer(27, 780, 2, true), ...customer(33.5, 900, 3, false),
  ...customer(38, 520, 2, true),
  { at: 12, name: 'truck' as const, near: 0, side: 0.9 }, { at: 18.4, name: 'crate' as const, near: 640, side: 0.6 }, ...walk(18.9, 3.6, 760, [0.6, -0.2]), { at: 22.8, name: 'crate' as const, near: 800, side: -0.2 },
  ...[23.9, 24.7, 25.6, 26.4, 27.5, 28.3].map((at): Moment => ({ at, name: 'shelf', near: 820, side: -0.2 })),
  { at: 30.5, name: 'warning' as const }, { at: 31.6, name: 'button' as const }, { at: 32.1, name: 'tablet' as const },
  { at: 36, name: 'place' as const, near: 900, side: 0 }, ...[38, 38.6, 39.4, 40, 40.8, 41.4].map((at): Moment => ({ at, name: 'build', near: 880, side: 0.1 })), { at: 42.2, name: 'ready' as const, near: 880, side: 0.1 },
  { at: 45, name: 'levelUp' as const }, { at: 58.5, name: 'shopClose' as const, near: 1000, side: 0 },
].toSorted((a, b) => a.at - b.at))

/** Quanti clienti si vedono, nello stesso minuto: è ciò che fa crescere il brusio. */
export const PEOPLE = [[3, 1], [10, 2], [17, 3], [22, 4], [28, 5], [35, 6], [41, 5], [47, 3], [53, 1], [57, 0]] as const

const every = (seconds: number, from: number, moment: (i: number) => Omit<Moment, 'at'>): Moment[] =>
  Array.from({ length: Math.floor((58 - from) / seconds) }, (_, i) => ({ at: from + i * seconds + 0.13 * ((i * 7) % 5), ...moment(i) }))
/** Lo stesso minuto a negozio pieno, con 400 persone: due che camminano in mezzo alla vista, tre casse che non si fermano, mani su tutti i ripiani. */
export const FULL_MINUTE: readonly Moment[] = [
  ...every(21, 1, () => ({ name: 'entranceDoor', near: 300, side: -0.8 })), ...every(0.26, 0, (i) => ({ name: 'steps', near: 950 - (i % 4) * 60, side: (i % 2) - 0.5 })),
  ...every(0.7, 0.4, (i) => ({ name: 'shelf', near: 300 + (i * 173) % 650, side: ((i * 37) % 19) / 10 - 0.9 })), ...every(6.5, 2, (i) => ({ name: 'coolerDoor', near: 400 + (i * 210) % 500, side: -0.4 })),
  ...[0, 1, 2].flatMap((till) => [...every(1.2, till * 0.4, () => ({ name: 'scanner' as const, near: 700 - till * 150, side: 0.3 + till * 0.25 })), ...every(9, 4 + till * 3, () => ({ name: 'sale' as const, near: 700 - till * 150, side: 0.3 + till * 0.25 }))]),
].toSorted((a, b) => a.at - b.at)
export const EVERYONE = [[0, 400]] as const
