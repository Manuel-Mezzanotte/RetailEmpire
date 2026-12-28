// Le tre qualità (docs/tecnica/negozio-3d.md, 8). Questi numeri stanno solo qui.
import type { Settings } from './stage'

export type Quality = Settings['quality']

export interface Level {
  /** Punti disegnati per ogni punto della pagina, e quanti in tutto, al massimo. */
  readonly density: number; readonly points: number
  /** Lato della mappa delle ombre, in punti: 0, nessuna. `always`: rifatta a ogni fotogramma. */
  readonly shadow: number; readonly always: boolean
  /** Superfici lucide e metalliche, e i riflessi della stanza. */
  readonly shiny: boolean; readonly reflections: boolean
  /** La striscia di luce sul pavimento davanti ai vetri (CO-127). */
  readonly windowLight: boolean
  /** Lato di un'etichetta sulle confezioni, in punti. */
  readonly label: number
  /** Fin dove si vedono i modelli da vicino, in metri dalla telecamera. */
  readonly near: number
}
export const LEVELS: Readonly<Record<Quality, Level>> = {
  high: { density: 2, points: 8_300_000, shadow: 4096, always: true, shiny: true, reflections: true, windowLight: true, label: 256, near: 34 },
  medium: { density: 1.5, points: 4_700_000, shadow: 2048, always: false, shiny: true, reflections: false, windowLight: true, label: 128, near: 24 },
  low: { density: 1, points: 2_100_000, shadow: 0, always: false, shiny: false, reflections: false, windowLight: true, label: 128, near: 14 },
}

/** Quanti punti veri per ogni punto della pagina: quelli dello schermo, entro i due limiti della qualità. */
export function densityFor(level: Level, screen: number, width: number, height: number): number {
  return Math.min(level.density, screen, Math.sqrt(level.points / Math.max(1, width * height)))
}

/** Di quanto bisogna riavvicinarsi, sotto il confine, per rivedere i modelli da vicino: così non vanno e vengono. */
const BACK = 0.9
/** Se si vedono i modelli da vicino, sapendo se si vedevano già. */
export function seesNear(level: Level, distance: number, before: boolean): boolean {
  return distance < (before ? level.near : level.near * BACK)
}
