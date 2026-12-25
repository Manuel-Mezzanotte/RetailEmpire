// Impacchettare e riaprire una partita (docs/tecnica/salvataggi.md, 1-3).
import type { Cents, Id } from '../../shared/basics'
import type { FromRules } from '../../shared/envelopes'
import type { SlotSummary } from '../../shared/slots'
import { countUnits } from '../goods/count'
import type { State } from '../state'
import { columns, rows, type Folded } from './columns'

/** Ciò che deve tornare riaprendo il file, e dopo ogni conversione. */
export interface Totals { readonly units: number; readonly balance: Cents; readonly xp: number; readonly nextId: Id }
/** La parte del file che scrivono le regole. Il processo ci aggiunge la versione del gioco e ciò che è della pagina. */
export interface SavedGame extends Folded { readonly format: number; readonly game: string; readonly totals: Totals }

/**
 * Le conversioni, una per passo: la prima porta il formato 1 al 2, e così via. Ognuna riceve il file vecchio e dà il nuovo, senza guardare
 * il catalogo di oggi. Finché la fase 1 non è chiusa il formato resta 1, perché nessuno ha partite da conservare.
 */
const CONVERSIONS: readonly ((old: SavedGame) => SavedGame)[] = []
/** Cresce di uno ogni volta che cambia la forma dello stato. */
export const FORMAT = CONVERSIONS.length + 1

/** Una partita che non si apre (PA-119): lo slot resta com'è. */
export class CannotOpen extends Error {
  constructor(readonly why: Extract<FromRules, { kind: 'cannotOpen' }>['why'], message: string, options?: ErrorOptions) { super(message, options) }
}

export const totalsOf = (state: State): Totals =>
  ({ units: countUnits(state), balance: state.money.balance, xp: state.growth.xp, nextId: state.nextId })

export const pack = (state: State): SavedGame => ({ format: FORMAT, game: state.game, totals: totalsOf(state), ...columns(state) })

/** Riapre una partita. Se è di un formato vecchio la converte; se qualcosa non torna non la apre, e dice perché. */
export function unpack(saved: SavedGame): State {
  const { format } = saved
  if (!Number.isSafeInteger(format) || format < 1) throw new CannotOpen('broken', `salvataggi: il formato è ${format}`)
  if (format > FORMAT) throw new CannotOpen('newer', `salvataggi: il formato è ${format}, qui si arriva a ${FORMAT}`)
  const why = format < FORMAT ? 'convert' : 'broken'
  try {
    const now = CONVERSIONS.slice(format - 1).reduce((old, convert) => convert(old), saved)
    const state = rows(now) as State
    if (state.game !== saved.game) throw new Error(`è la partita «${state.game}» invece di «${saved.game}»`)
    const totals = totalsOf(state)
    for (const key of ['units', 'balance', 'xp', 'nextId'] as const) {
      if (totals[key] !== saved.totals[key]) throw new Error(`${key} era ${saved.totals[key]}, riaprendo è ${totals[key]}`)
    }
    return state
  } catch (cause) {
    throw new CannotOpen(why, `salvataggi: la partita non torna (${String(cause)})`, { cause })
  }
}

/** Ciò che si legge su uno slot (PA-87). La versione del gioco la aggiunge il processo. */
export const summaryOf = ({ shop, now, money, growth }: State): Omit<SlotSummary, 'build'> =>
  ({ shop: shop.name, symbol: shop.symbol, main: shop.main, second: shop.second, now, balance: money.balance, level: growth.level, format: FORMAT })
