// Se le misure del disegno stanno nei limiti (docs/tecnica/negozio-3d.md, 9). Conti puri.

interface Rhythm { readonly fps: number; readonly longest: number; readonly slow: number }
export interface Row { readonly rhythm?: Rhythm | null; readonly quality: 'high' | 'medium' | 'low'; readonly view: string; readonly ms: number; readonly calls: number; readonly triangles: number; readonly width: number; readonly height: number; readonly memory: number }
export interface Measures { readonly card: string; readonly browser: string; readonly window: readonly [width: number, height: number]; readonly people: number; readonly script: number; readonly rows: readonly Row[] }

type Limits = Readonly<Record<Row['quality'], { readonly ms: number; readonly calls: number; readonly triangles: number }>>
const limitsOf = ([high, medium, low]: readonly [number, number, number], calls: number, [most, others]: readonly [number, number], shaded = calls): Limits =>
  ({ high: { ms: high, calls: shaded, triangles: most }, medium: { ms: medium, calls, triangles: others }, low: { ms: low, calls, triangles: others } })
const FIFTY = limitsOf([6, 4, 3], 130, [800_000, 500_000])
/**
 * `full` è `full-plan` con le regole vere. Vale come la scena «50» (docs/fasi/fase-1.md, 3), tranne per le chiamate in Alta, dove ogni pezzo di
 * persona e ogni arredo ne costa una in più per la sua ombra: sono contate per tutta la fase 2 (docs/tecnica/negozio-3d.md, 9). «Peggiore» un
 * limite non ce l'ha.
 */
const FULL = limitsOf([6, 4, 3], 130, [800_000, 500_000], 180)
export const LIMITS: Readonly<Record<string, Limits>> = {
  full: FULL, 50: FIFTY, 100: limitsOf([7, 4.5, 3], 130, [1_500_000, 800_000]), 200: limitsOf([9, 6, 4], 180, [3_000_000, 1_600_000]), 400: limitsOf([12, 8, 5], 260, [6_000_000, 3_500_000]),
}
/** Al ritmo vero: mai sotto 60 al secondo, e nessun fotogramma oltre i 50 ms (docs/tecnica/negozio-3d.md, 10). Uno schermo a 60 ne dà a volte 59,9. */
const SMOOTH = { fps: 59, longest: 50 }
/** I punti disegnati con uno schermo Retina da 1920 × 1080: con meno, il tempo sembrerebbe più bello. */
const POINTS = { high: [3840, 2160], medium: [2880, 1620], low: [1920, 1080] } as const
/** Di quanto può peggiorare rispetto all'ultima unione prima che se ne cerchi il motivo. Sotto mezzo millesimo è rumore. */
const WORSE = 1.2, NOISE = 0.5

export const nameOf = ({ quality, view }: Row): string => `${quality} ${view}`

/** Ciò che supera un limite, o rende la misura senza valore: ferma l'unione. */
export function broken({ card, rows }: Measures, limits: Limits | undefined = LIMITS.full): string[] {
  const said = /swiftshader|llvmpipe|software/i.test(card) ? [`non c'è una scheda grafica vera: ${card}`] : []
  if (rows.length !== 9) said.push(`le misure sono ${rows.length} invece di 9`)
  for (const row of rows) {
    const limit = limits?.[row.quality], [width, height] = POINTS[row.quality]
    if (row.width !== width || row.height !== height) said.push(`${nameOf(row)}: ${row.width} × ${row.height} punti invece di ${width} × ${height}`)
    if (row.rhythm && !(row.rhythm.fps >= SMOOTH.fps && row.rhythm.longest <= SMOOTH.longest)) said.push(`${nameOf(row)}: ${Math.round(row.rhythm.fps)} fotogrammi al secondo, il più lungo ${Math.round(row.rhythm.longest)} ms`)
    if (limit) for (const what of ['ms', 'calls', 'triangles'] as const) if (!(row[what] <= limit[what])) said.push(`${nameOf(row)}: ${what} ${Math.round(row[what] * 100) / 100}, il limite è ${limit[what]}`)
  }
  return said
}

/** Ciò che è peggiorato di oltre un quinto dall'ultima volta: non ferma niente, ma chi unisce cerca il motivo. Con un'altra scheda i tempi non si confrontano. */
export function slower({ card, rows }: Measures, before: Measures): string[] {
  return rows.flatMap((row) => {
    const old = before.rows.find((one) => nameOf(one) === nameOf(row))
    if (!old) return []
    return (['ms', 'calls', 'triangles', 'memory'] as const).flatMap((what) => {
      const worse = row[what] > old[what] * WORSE && (what !== 'ms' || (card === before.card && row.ms - old.ms > NOISE))
      return worse ? [`${nameOf(row)}: ${what} da ${Math.round(old[what] * 100) / 100} a ${Math.round(row[what] * 100) / 100}`] : []
    })
  })
}
