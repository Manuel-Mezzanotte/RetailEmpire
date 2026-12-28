// Che cosa si legge prima di saltare (PA-82): le quattro ore di PA-78, e per ognuna che cosa succede fino ad allora.
import { HOUR, SKIPS } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { SkipChoice } from '../../shared/pages/opening'
import { beside } from '../beside'
import { cratesOf } from '../goods/count'
import { ownerOf } from '../people/owner'
import type { State } from '../state'
import { tasksOf } from '../tasks/list'
import { advance } from '../time/advance'
import { dayOf } from '../time/clock'
import { stopWaiting } from './opening'
import { comingBy, landingOf, whyNotSkip, type Before } from './skip'

/** Vuoto se non si può saltare. */
export function skipsOf(state: State): readonly SkipChoice[] {
  if (whyNotSkip(state)) return []
  const choices = SKIPS.flatMap((before): readonly { readonly before: Before; readonly at: Time }[] => {
    const at = landingOf(state, before)
    return at === null ? [] : [{ before, at }]
  })
  const left = leftToBuild(state, choices.map(({ at }) => at).filter((at) => at > state.now))
  return choices.map(({ before, at }) => {
    const days = dayOf(at) - dayOf(state.now)
    if (at <= state.now) return { before, at, days, passed: true, crates: 0, parcels: 0, toBuild: 0 }
    const { goods, parcels } = comingBy(state, at)
    return { before, at, days, passed: false, crates: cratesOf(goods), parcels: parcels.length, toBuild: left.get(at)! }
  })
}

/** Quanti pacchi ci saranno a quell'ora, se intanto nessuno ne monta: quelli già qui, e quelli che arrivano. */
const parcelsBy = (state: State, at: Time): number => state.furniture.filter(({ state: stage }) => stage === 'parcel').length + comingBy(state, at).parcels.length
/** Se il proprietario arriverà a montare un pacco. Se a un certo punto della lista deve servire no: con il negozio chiuso da lì non si muove (PA-81). */
function willBuild(state: State): boolean {
  const works = tasksOf(state, ownerOf(state)).map(({ work }) => work.kind), serves = works.indexOf('serve')
  return (serves < 0 ? works : works.slice(0, serves)).includes('build')
}
/**
 * Quanti pacchi resteranno da montare a ognuna di quelle ore. Il proprietario ne monta quanti ne ha in lista, fra un lavoro e l'altro
 * (PA-81): quanto ci mette lo dice solo il gioco, quindi si prova su una copia. *Perché non un conto:* un giro di «Rifornisci» dipende da
 * ogni passo e da ogni collo. Il risultato vale fino alla prossima mossa: la pagina si rilegge quattro volte al secondo.
 */
function leftToBuild(state: State, times: readonly Time[]): ReadonlyMap<Time, number> {
  if (!willBuild(state)) return new Map(times.map((at) => [at, parcelsBy(state, at)]))
  const side = beside(state), known = side.toBuild
  if (known && times.every((at) => known.has(at))) return known
  const trial = JSON.parse(JSON.stringify(state)) as State, left = new Map<Time, number>()
  stopWaiting(trial)                                 // come quando si salta (PA-76)
  for (const at of times.toSorted((a, b) => a - b)) {
    while (trial.now < at && willBuild(trial)) advance(trial, Math.min(at, trial.now + HOUR))
    left.set(at, parcelsBy(trial, at))
  }
  side.toBuild = left
  return left
}
