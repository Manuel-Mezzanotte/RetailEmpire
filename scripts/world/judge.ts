// Se le misure del disegno stanno nei limiti (docs/tecnica/negozio-3d.md, 9). Conti puri.

export interface Row { readonly quality: 'high' | 'medium' | 'low'; readonly view: string; readonly ms: number; readonly calls: number; readonly triangles: number; readonly width: number; readonly height: number; readonly memory: number }
export interface Measures { readonly card: string; readonly browser: string; readonly window: readonly [width: number, height: number]; readonly people: number; readonly script: number; readonly rows: readonly Row[] }

/** I limiti della scena «50», che nei primi tre giri valgono per `full-plan` (docs/fasi/fase-1.md, 3). */
const LIMITS = { high: { ms: 6, calls: 110, triangles: 800_000 }, medium: { ms: 4, calls: 110, triangles: 500_000 }, low: { ms: 3, calls: 110, triangles: 500_000 } } as const
/** I punti disegnati con uno schermo Retina da 1920 × 1080: con meno, il tempo sembrerebbe più bello. */
const POINTS = { high: [3840, 2160], medium: [2880, 1620], low: [1920, 1080] } as const
/** Di quanto può peggiorare rispetto all'ultima unione prima che se ne cerchi il motivo. Sotto mezzo millesimo è rumore. */
const WORSE = 1.2, NOISE = 0.5

export const nameOf = ({ quality, view }: Row): string => `${quality} ${view}`

/** Ciò che supera un limite, o rende la misura senza valore: ferma l'unione. */
export function broken({ card, rows }: Measures): string[] {
  const said = /swiftshader|llvmpipe|software/i.test(card) ? [`non c'è una scheda grafica vera: ${card}`] : []
  if (rows.length !== 9) said.push(`le misure sono ${rows.length} invece di 9`)
  for (const row of rows) {
    const limit = LIMITS[row.quality], [width, height] = POINTS[row.quality]
    if (row.width !== width || row.height !== height) said.push(`${nameOf(row)}: ${row.width} × ${row.height} punti invece di ${width} × ${height}`)
    for (const what of ['ms', 'calls', 'triangles'] as const) if (!(row[what] <= limit[what])) said.push(`${nameOf(row)}: ${what} ${Math.round(row[what] * 100) / 100}, il limite è ${limit[what]}`)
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
