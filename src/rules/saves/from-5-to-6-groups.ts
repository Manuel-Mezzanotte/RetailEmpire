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
//
// Le vendite giorno per giorno non si tenevano (SO-77): si rifanno dagli scontrini che il registro ha ancora, cioè gli ultimi sette giorni e oggi.
//
// L'olio si torna a ordinare (SV-21). Chi lo ha su un ripiano in sala si trova aperta la sua famiglia, come se ce lo avesse messo oggi: se no nessuno
// lo cercherebbe più, perché una famiglia la apre solo un cartellino messo dopo (CL-38). Non è una novità da leggere.
import { LEDGER_DAYS } from '../../catalog'
import { byName, type Plain } from './plain'

export function withGroups(old: Plain): Plain {
  const visits = old.visits as Plain, shop = old.shop as Plain, history = old.history as Plain, money = old.money as Money, { days } = money
  const isOpen = shop.state === 'open', nextOrder = old.nextOrder as number
  return {
    ...old,
    growth: withOil(old.growth as Plain, old.furniture as readonly Piece[], days[days.length - 1].day),
    nextOrder: isOpen ? nextOrder + 1 : nextOrder,
    people: (old.people as readonly Plain[]).map(({ visit, ...person }) => ({ ...person, visit: visit === null ? null : asPassing(visit as Plain) })),
    visits: {
      photo: visits.photo, late: [], inside: [], openDays: days.slice(0, -1).filter(hadCustomers).length,
      wake: isOpen ? old.now : null, order: isOpen ? nextOrder : visits.order,
    },
    groups: [],
    // nessuno li aveva ancora scelti (ME-68)
    limits: [],
    history: { ...history, visits: [], sales: { days: salesOf(money), weeks: [] }, hours: [] },
  }
}
/** I giorni che il registro ha riga per riga, anche quelli senza una vendita, e di ognuno i pezzi dei suoi scontrini in ordine di prodotto. */
function salesOf({ days, rows }: Money): readonly unknown[] {
  return days.slice(0 - LEDGER_DAYS - 1).map(({ day }) => {
    const lines = rows.filter((row) => row.day === day && row.kind === 'sale').flatMap((row) => row.lines), products = [...new Set(lines.map(({ product }) => product))].sort(byName)
    return { day, goods: products.map((product) => {
      const its = lines.filter((line) => line.product === product)
      return { product, units: its.reduce((sum, { units }) => sum + units, 0), income: its.reduce((sum, { units, price }) => sum + units * price, 0) }
    }) }
  })
}
interface Money { readonly days: readonly Account[]; readonly rows: readonly { readonly day: number; readonly kind: string; readonly lines: readonly Line[] }[] }
interface Line { readonly product: string; readonly units: number; readonly price: number }
/** I due scaffali del retro che si compravano nella fase 1: lì l'olio non è in vendita. */
const RACKS = ['storage-rack-small', 'cold-storage-rack']
interface Piece { readonly model: string; readonly shelves: readonly { readonly label: string | null; readonly product: string | null }[] }
function withOil(growth: Plain, furniture: readonly Piece[], today: number): Plain {
  const families = growth.families as readonly { readonly node: string }[], isOil = (what: string | null): boolean => what === 'olive-oil'
  const isOnSale = furniture.some(({ model, shelves }) => !RACKS.includes(model) && shelves.some(({ label, product }) => isOil(label) || isOil(product)))
  return isOnSale && !families.some(({ node }) => node === 'node-breakfast') ? { ...growth, families: [...families, { node: 'node-breakfast', since: today }] } : growth
}
interface Account { readonly day: number; readonly receipts: number; readonly causes: readonly unknown[]; readonly closing: number }
const hadCustomers = ({ receipts, causes, closing }: Account): boolean => receipts + causes.length + closing > 0
const asPassing = (visit: Plain): Plain => ({ ...visit, party: null, swap: null, swaps: [], impulse: null, lacked: [], browse: null, thoughts: [], list: (visit.list as readonly Plain[]).map((article) => ({ ...article, matters: 'normal' })) })
