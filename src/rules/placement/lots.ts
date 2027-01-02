// I terreni intorno (CO-14, CO-15): quali si possono comprare, e quando.
import { LOTS, getStructure, type Lot } from '../../catalog'
import type { Cents } from '../../shared/basics'
import type { StructureLook } from '../../shared/frame'
import type { Reason } from '../../shared/reasons'
import { tooPoor } from './furniture'

/** Se due rettangoli hanno un pezzo di lato in comune: toccarsi in un angolo non basta. */
function shareSide(a: Lot, b: Lot): boolean {
  /** Di quante caselle si sovrappongono, lungo un verso: 0 se si toccano e basta, meno di 0 se sono lontani. */
  const along = (from: number, long: number, other: number, otherLong: number): number => Math.min(from + long, other + otherLong) - Math.max(from, other)
  const cols = along(a.at.col, a.width, b.at.col, b.width), rows = along(a.at.row, a.depth, b.at.row, b.depth)
  return (cols === 0 && rows > 0) || (rows === 0 && cols > 0)
}

/** I terreni che non sono ancora del giocatore, nell'ordine dei loro numeri. */
export const lotsLeft = ({ lots }: Pick<StructureLook, 'lots'>): readonly Lot[] => LOTS.filter(({ number }) => !lots.includes(number))
/** Se tocca con un lato un terreno già del giocatore (CO-15). Gli altri hanno il lucchetto (SC-47). */
export const lotOpen = ({ lots }: Pick<StructureLook, 'lots'>, lot: Lot): boolean => lots.some((own) => shareSide(LOTS[own], lot))

/** Quanto costa: il prezzo è solo del suolo, asfalto compreso (CO-17). */
export const lotPrice = ({ model }: Lot): Cents => (model === null ? 0 : getStructure(model).price)
/** Perché un terreno non si può comprare; `impossible` se non c'è, o se è già suo. */
export function checkLot(structure: Pick<StructureLook, 'lots'>, number: number, balance: Cents): Reason | null {
  const lot = lotsLeft(structure).find((one) => one.number === number)
  if (!lot) return { code: 'impossible' }
  return lotOpen(structure, lot) ? tooPoor(lotPrice(lot), balance) : { code: 'lot.apart' }
}
