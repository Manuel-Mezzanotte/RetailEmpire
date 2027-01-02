// Che cosa è stampato su ogni confezione: il formato di packs.json (docs/tecnica/modelli.md, 7). Lo scrive art/build.py dai disegni di
// art/prints, lo disegna src/world/pack-sheet.ts, lo controlla `npm run models:check`.

/** Un colore: esadecimale, «main» o «second», cioè i due del prodotto, oppure un nome che il passo `use` traduce. */
export type Paint = string
export type Where = 'left' | 'center' | 'right'
export type Letters = 'normal' | 'narrow'

/** Un passo del disegno. Misure in millimetri, con la y verso il basso. I tracciati usano solo M, L, H, V, C, Q e Z. */
export type Step =
  | readonly [kind: 'fill', paint: Paint, path: string]
  /** Con le punte e gli angoli tondi. */
  | readonly [kind: 'line', paint: Paint, thick: number, path: string]
  /** Tanti tondini uguali: x, y, x, y… */
  | readonly [kind: 'dots', paint: Paint, radius: number, spots: readonly number[]]
  /** I passi si vedono solo dentro il tracciato. */
  | readonly [kind: 'clip', path: string, inside: readonly Step[]]
  /** Un motivo che si ripete: ogni quanto, e quante volte, in orizzontale e in verticale. */
  | readonly [kind: 'tile', everyX: number, everyY: number, timesX: number, timesY: number, each: readonly Step[]]
  /** Un disegno di `parts`, con i suoi colori. */
  | readonly [kind: 'use', part: string, x: number, y: number, scale: number, degrees: number, paints: Readonly<Record<string, Paint>>]
  /** Il nome corto del prodotto, nella lingua di chi gioca. Riempie il riquadro e non ne esce; `high` è l'altezza delle maiuscole. */
  | readonly [kind: 'name', paint: Paint, x: number, y: number, wide: number, high: number, where: Where, letters: Letters]
  /** Il nome intero, in maiuscolo, per i prodotti che sul cartellino hanno un'abbreviazione («ACQUA FRIZZ.»). Va su due righe, se così viene più grande. */
  | readonly [kind: 'full', paint: Paint, x: number, y: number, wide: number, high: number, where: Where, letters: Letters]
  /** Una scritta uguale in tutte le lingue, come «1 kg». */
  | readonly [kind: 'text', text: string, paint: Paint, x: number, y: number, wide: number, high: number, where: Where, letters: Letters]

export interface PackSheet {
  /** Largo e alto quanto vuole la forma del prodotto. */
  readonly size: readonly [wide: number, high: number]
  /** Il secondo colore del prodotto: tappo, coperchio, bordi. */
  readonly second: string
  readonly steps: readonly Step[]
}
export interface PackSheets {
  /** I disegni che servono a più confezioni: i marchi, il codice a barre, la tabella. */
  readonly parts: Readonly<Record<string, readonly Step[]>>
  /** Un foglio per prodotto, con il suo id. */
  readonly packs: Readonly<Record<string, PackSheet>>
}
