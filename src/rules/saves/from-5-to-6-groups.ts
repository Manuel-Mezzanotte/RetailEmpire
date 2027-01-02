// Dal formato 5 al 6: finiscono i passanti della fase 1 e cominciano i gruppi del quartiere (CL-12, CL-02).
//
// Chi è già nel lotto resta chi era: stesso nome, stesso aspetto, stessa lista, e finisce la visita come l'aveva cominciata. Non si inventa un
// gruppo per lui: il suo numero era quello di un cliente di quel giorno, non di qualcuno che abita lì. `party` è `null` per questo, e di lui dopo
// non resta un ricordo. Nella fase 1 ogni articolo era «Normale» (SO-07).
//
// Chi non era ancora uscito di casa non arriva più, nemmeno chi era stato rimandato: da adesso vengono i gruppi. Se il negozio è aperto la
// sveglia suona subito, e cerca lei il prossimo.
//
// I giorni di apertura non si contavano. Qui sono i giorni finiti in cui si sa che qualcuno è venuto: ha pagato, ha rinunciato, o è uscito
// perché si chiudeva. Chi ha giocato una settimana ha già passato i primi sette giorni (CL-40, CL-146); chi ha giocato due giorni no.
import type { Plain } from './plain'

export function withGroups(old: Plain): Plain {
  const visits = old.visits as Plain, shop = old.shop as Plain, history = old.history as Plain, { days } = old.money as { readonly days: readonly Account[] }
  const isOpen = shop.state === 'open', nextOrder = old.nextOrder as number
  return {
    ...old,
    nextOrder: isOpen ? nextOrder + 1 : nextOrder,
    people: (old.people as readonly Plain[]).map(({ visit, ...person }) => ({ ...person, visit: visit === null ? null : asPassing(visit as Plain) })),
    visits: {
      photo: visits.photo, late: [], inside: [], openDays: days.slice(0, -1).filter(hadCustomers).length,
      wake: isOpen ? old.now : null, order: isOpen ? nextOrder : visits.order,
    },
    groups: [],
    // nessuno li aveva ancora scelti (ME-68)
    limits: [],
    history: { ...history, visits: [] },
  }
}
interface Account { readonly receipts: number; readonly causes: readonly unknown[]; readonly closing: number }
const hadCustomers = ({ receipts, causes, closing }: Account): boolean => receipts + causes.length + closing > 0
const asPassing = (visit: Plain): Plain => ({ ...visit, party: null, swap: null, swaps: [], impulse: null, lacked: [], browse: null, list: (visit.list as readonly Plain[]).map((article) => ({ ...article, matters: 'normal' })) })
