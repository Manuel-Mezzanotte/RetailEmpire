// Misure e id (docs/tecnica/formati.md, 1).

/** Millesimi di minuto dalle 00:00 del giorno 1. Un minuto è 1 000, un'ora 60 000, un giorno 1 440 000. */
export type Time = number
/** Centesimi interi: 1,60 € è 160. */
export type Cents = number
/** Centesimi di ingombro o di spazio: 1,25 è 125. */
export type Size = number
/** Parti su mille: un'energia del 75% è 750. */
export type PerMille = number

/** Una voce del catalogo: 'fresh-milk'. */
export type CatalogId = string
/** Una cosa della partita. Non cambia e non si riusa mai. */
export type Id = number
/** Il posto di una persona o di un arredo nei messaggi alla vista, da 0 a 65 535. Si riusa. */
export type Slot = number

/** 0 nord, 1 est, 2 sud, 3 ovest. */
export type Facing = 0 | 1 | 2 | 3
/** Una casella: colonna da 1 a 120 verso est, riga verso sud, piano da 0 a 4. Le righe da 1 a 84 sono l'isolato, 85 e 86 il marciapiede pubblico, dalla 87 la strada. */
export interface Cell { readonly col: number; readonly row: number; readonly floor: number }
/** Dove sta una cosa: la sua casella più a nord e più a ovest, anche da girata (CO-03), e verso dove guarda il fronte. */
export interface Place extends Cell { readonly facing: Facing }
/** Il bordo fra due caselle: sempre il lato nord o il lato ovest di una casella, così si scrive in un modo solo. */
export interface Edge extends Cell { readonly side: 'north' | 'west' }
/** Il lato di una porzione di edificio, in caselle (CO-23, CO-34). */
export type Portion = 1 | 3 | 6
/** Un arredo dentro una frase: «Cassa 1» (CO-123). Mai un id da solo. */
export interface Named { readonly id: Id; readonly model: CatalogId; readonly number: number }
/** Una tinta: 0-7 le neutre, 8-15 le chiare, 16-23 le forti di AS-26, dall'alto in basso; 24-29 i sei colori di PA-21. */
export type Tint = number

/** Quante colonne e quante righe ha un piano: le 84 dell'isolato e le due del marciapiede pubblico. */
export const COLUMNS = 120
export const ROWS = 86

/**
 * Il numero di una casella (regole.md, 7). È anche il suo posto negli elenchi con una voce per casella, come `rooms` e `floorTints`
 * di StructureLook: quelli tengono un piano alla volta, quindi lì il piano si conta 0.
 */
export function cellNumber(cell: Cell): number {
  return (cell.row - 1) * COLUMNS + (cell.col - 1) + cell.floor * COLUMNS * ROWS
}
/** La casella dal suo numero: il contrario di `cellNumber`. */
export function cellFrom(number: number): Cell {
  const inFloor = number % (COLUMNS * ROWS)
  return { col: (inFloor % COLUMNS) + 1, row: Math.floor(inFloor / COLUMNS) + 1, floor: Math.floor(number / (COLUMNS * ROWS)) }
}

/** Il centro di una casella nella vista, in metri: x cresce verso est, z verso sud. */
export function cellCenter(cell: Cell): { readonly x: number; readonly z: number } {
  return { x: cell.col - 0.5, z: cell.row - 0.5 }
}

/** Una casella contata dall'angolo del lotto di partenza, come negli esempi dei capitoli: lot(12, 11) è la (60, 77). */
export function lot(col: number, row: number, floor = 0): Cell {
  return { col: col + 48, row: row + 66, floor }
}
