// «Rimetti a posto»: ciò che ha in mano torna dove l'ha preso, e lui si ferma lì (ME-65).
import { errand } from './errand'

/** Non c'è niente da decidere: chi ha della merce in mano e nessun posto dove portarla la rimette a posto da solo (trips.ts). */
export const putBack = errand<'putBack'>({
  check: (_, { goods }) => (goods.length === 0 ? { code: 'putBack.nothing' } : null),
  plan: () => null,
  places: () => [],
  own: () => ({ kind: 'putBack' }),
})
