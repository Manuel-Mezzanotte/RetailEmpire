// Impacchettare e riaprire una partita (docs/tecnica/salvataggi.md, 1-3).
import type { Cents, Id } from '../../shared/basics'
import type { FromRules, PageState } from '../../shared/envelopes'
import type { SlotSummary } from '../../shared/slots'
import { countUnits } from '../goods/count'
import { whyNotPlay } from '../possible'
import type { State } from '../state'
import { columns, rows, type Folded } from './columns'
import { withPrices } from './from-1-to-2-prices'
import { withMoments } from './from-2-to-3-moments'
import { withLists } from './from-3-to-4-lists'
import { withCrates } from './from-4-to-5-crates'
import { withMoneyOfTheDay } from './from-4-to-5-money'
import { withGroups } from './from-5-to-6-groups'
import { withBoughtCells } from './from-6-to-7-building'
import type { Plain } from './plain'
import { GAME, PAGE } from './state-shape'

/** Ciò che deve tornare riaprendo il file, e dopo ogni conversione. */
export interface Totals { readonly units: number; readonly balance: Cents; readonly xp: number; readonly nextId: Id }
/** La parte del file che scrivono le regole. Il processo ci aggiunge la versione del gioco e ciò che è della pagina. */
export interface SavedGame extends Folded { readonly format: number; readonly game: string; readonly totals: Totals }

/**
 * Le conversioni, una per passo: la prima porta il formato 1 al 2, e così via. Ognuna riceve lo stato vecchio, già aperto, e dà il nuovo,
 * senza guardare il catalogo di oggi. Prima di aggiungerne una si lancia `npm run saves:freeze`.
 */
const CONVERSIONS: readonly ((old: Plain) => Plain)[] = [withPrices, withMoments, withLists, (old) => withMoneyOfTheDay(withCrates(old)), withGroups, withBoughtCells]
/** Cresce di uno ogni volta che cambia la forma dello stato. */
export const FORMAT = CONVERSIONS.length + 1

/** Una partita che non si apre (PA-119): lo slot resta com'è. */
export class CannotOpen extends Error {
  constructor(readonly why: Extract<FromRules, { kind: 'cannotOpen' }>['why'], message: string, options?: ErrorOptions) { super(message, options) }
}

export const totalsOf = (state: State): Totals =>
  ({ units: countUnits(state), balance: state.money.balance, xp: state.growth.xp, nextId: state.nextId })

export const pack = (state: State): SavedGame => ({ format: FORMAT, game: state.game, totals: totalsOf(state), ...columns(state) })

/** Riapre una partita (PA-119). Se non può andare avanti non la apre: si fermerebbe dopo, e nel frattempo si salverebbe sopra quella buona. */
export function unpack(saved: SavedGame): State {
  return orCannotOpen(saved, () => {
    const state = rebuild(saved), problem = whyNotPlay(state)
    if (problem) throw new Error(`${problem.rule}: ${problem.says}`)
    return state
  })
}
/** La partita com'è scritta nel file, senza guardare se può andare avanti: lo guarda già chi controlla. */
export const reread = (saved: SavedGame): State => orCannotOpen(saved, () => rebuild(saved))

/**
 * Se il file è di un formato vecchio lo converte; poi guarda che ci sia tutto, e che i totali tornino. *Perché si guarda ogni voce:* una
 * partita a cui ne manca una si aprirebbe zitta, e poi si salverebbe sopra quella buona.
 */
function rebuild(saved: SavedGame): State {
  const opened = CONVERSIONS.slice(saved.format - 1).reduce<unknown>((old, convert) => convert(old as Plain), rows(saved)), wrong = GAME(opened)
  if (wrong !== null) throw new Error(`stato${wrong}`)
  const state = opened as State
  if (state.game !== saved.game) throw new Error(`è la partita «${state.game}» invece di «${saved.game}»`)
  const totals = totalsOf(state)
  for (const key of ['units', 'balance', 'xp', 'nextId'] as const) {
    if (totals[key] !== saved.totals[key]) throw new Error(`${key} era ${saved.totals[key]}, riaprendo è ${totals[key]}`)
  }
  return state
}
function orCannotOpen({ format }: SavedGame, open: () => State): State {
  if (!Number.isSafeInteger(format) || format < 1) throw new CannotOpen('broken', `salvataggi: il formato è ${format}`)
  if (format > FORMAT) throw new CannotOpen('newer', `salvataggi: il formato è ${format}, qui si arriva a ${FORMAT}`)
  try {
    return open()
  } catch (cause) {
    throw new CannotOpen(format < FORMAT ? 'convert' : 'broken', `salvataggi: la partita non torna (${String(cause)})`, { cause })
  }
}

/** Da dove si guardava quando si è salvato (AS-59). Se manca o è rovinato la partita si apre lo stesso, e si guarda dal posto di partenza. */
export const pageOf = (saved: unknown): PageState | null => (PAGE(saved) === null ? (saved as PageState) : null)

/** Ciò che si legge su uno slot (PA-87). La versione del gioco la aggiunge il processo. */
export const summaryOf = ({ shop, now, money, growth }: State): Omit<SlotSummary, 'build'> =>
  ({ shop: shop.name, symbol: shop.symbol, main: shop.main, second: shop.second, now, balance: money.balance, level: growth.level, format: FORMAT })
