// Le ore del negozio (SO-77): gente, fila e voci del conto, ora per ora. Si contano una volta sola, a mezzanotte, dalle visite e dal registro, che
// di quel giorno hanno ancora ogni riga. *Perché non mentre succede:* chi entra e chi esce lo scrive già, e un conto in più andrebbe tenuto pari.
import { DAY, HOUR, HOURS_KEPT } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { HourState, KindTotal, State } from '../state'
import { dayOf, startOf } from '../time/clock'

/** Da quando a quando, e in quanti. */
interface Stay { readonly from: Time; readonly to: Time; readonly many: number }
const STILL = Number.MAX_SAFE_INTEGER

/** Le ore di un giorno finito da poco, in cui è successo qualcosa. Ciò che si paga a mezzanotte è del giorno che finisce (SO-34), e della sua ultima ora. */
export function hoursOf({ history, people, money }: State, day: number): HourState[] {
  const start = startOf(day), end = start + DAY, isThatDay = ({ from, to }: Stay): boolean => from < end && to > start
  const visits = [...history.visits, ...people.flatMap(({ visit }) => (visit?.party ? [{ ...visit.party, left: STILL }] : []))]
  const inside = visits.flatMap(({ people: many, entered, out, left }) => (entered === null ? [] : [{ from: entered, to: out ?? left, many }])).filter(isThatDay)
  const waiting = visits.flatMap(({ joined, paid, out, left }) => (joined === null ? [] : [{ from: joined, to: paid ?? out ?? left, many: 1 }])).filter(isThatDay)
  const rows = money.rows.filter((row) => row.day === day)
  return Array.from({ length: DAY / HOUR }, (_, hour): HourState => {
    const from = start + hour * HOUR, to = from + HOUR, its = rows.filter(({ at }) => at >= from && (at < to || to === end)), kinds: KindTotal[] = []
    for (const { kind, amount } of its) {
      const total = kinds.find((one) => one.kind === kind)
      if (total) total.amount += amount
      else kinds.push({ kind, amount })
    }
    return {
      hour, entered: inside.filter((stay) => stay.from >= from && stay.from < to).length, bought: its.filter(({ kind }) => kind === 'sale').length,
      people: fullest(inside, from, to), line: fullest(waiting, from, to), kinds,
    }
  }).filter(({ people: many, kinds }) => many > 0 || kinds.length > 0)
}
/** Quanti insieme, nel momento più pieno di quell'ora: può essere l'inizio, o quando arriva qualcuno. */
const fullest = (stays: readonly Stay[], from: Time, to: Time): number =>
  Math.max(...[from, ...stays.map((stay) => stay.from).filter((at) => at > from && at < to)].map((at) => stays.reduce((sum, stay) => sum + (stay.from <= at && stay.to > at ? stay.many : 0), 0)))

/** A mezzanotte, prima di togliere le visite e le righe vecchie: si scrivono le ore del giorno finito, e se ne vanno quelle di 29 giorni fa. */
export function keepHours(state: State): void {
  const { history } = state, today = dayOf(state.now)
  history.hours.push({ day: today - 1, hours: hoursOf(state, today - 1) })
  history.hours = history.hours.filter(({ day }) => day >= today - HOURS_KEPT)
}
