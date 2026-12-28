// Il riepilogo dell'ultimo salto (SC-137, PA-83). Prima del primo, e finché corre, non c'è.
import type { SkippedPage } from '../../shared/pages/skipped'
import { beside } from '../beside'
import { noticesOf } from '../notices/shown'
import type { State } from '../state'

export function skipped(state: State): SkippedPage | null {
  const { skip } = beside(state)
  if (!skip || skip.built === null) return null
  const { from, to, goods, parcels, built } = skip
  // ciò che intanto è stato risolto non c'è più: di quello non c'è niente da fare. L'avviso delle consegne conta i colli di tutto il giorno, e
  // qui accanto a quelli del salto sarebbe un altro numero: la merce arrivata è già in `goods`
  return { page: 'skipped', at: state.now, from, to, goods, parcels, built, notices: noticesOf(state).filter(({ code, since }) => code !== 'delivery.arrived' && from < since && since <= to) }
}
