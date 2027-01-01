// Se ciò che un anello apre si può usare davvero con i nodi che si hanno (CA-36). Si rifà da capo partendo da «che cosa serve a ogni cosa»,
// senza guardare la parola `serve` del catalogo: così le due risposte si controllano a vicenda.
import { codes } from './csv'
import { together, wantedOf, type View, type Wanted } from './view'

/** Se una cosa si può comprare. */
type Have = (thing: string) => boolean

const SECOND_FLOOR = 'structure-second-floor'
const FLOORS = [SECOND_FLOOR, 'structure-third-floor', 'structure-fourth-floor', 'structure-fifth-floor']
/** Scale, atrio e montacarichi vogliono un piano sopra. */
const NEED_A_FLOOR = ['structure-stairs', 'structure-atrium', '135']
/** I varchi, i due tipi di etichetta e i posti dove si mettono (SQ-138). */
const GATES = ['168', '169'], TAGS = ['170', '171'], TAGGING_PLACES = ['129', '136', '137', '138']
const BULKY_CART = '132', CAMERAS = ['165', '166'], TURNING_CAMERA = '166'
const AT_CHECKOUTS = ['role-cashier', 'role-self-checkout-attendant']

/** Se una cosa aperta serve a qualcosa, con ciò che si ha. */
function works(view: View, thing: string, have: Have): boolean {
  const any = (things: Iterable<string>): boolean => [...things].some(have)
  if (view.products.has(thing) || view.supplies.has(thing)) return any(view.shownOn(thing))
  const role = view.roles.get(thing), piece = view.furniture.get(thing)
  if (role) return any(codes(role.postazione))
  if (NEED_A_FLOOR.includes(thing)) return have(SECOND_FLOOR)
  if (thing === BULKY_CART) return [...view.products.values()].some((product) => product.trasporto === 'ingombrante' && have(product.id))
  if (GATES.includes(thing)) return TAGS.every(have) && any(TAGGING_PLACES)
  if (TAGS.includes(thing) && !any(GATES)) return false
  if (!piece) return true
  if (piece.spazio !== '' && !view.inStockroom(piece) && !any(view.holds(thing))) return false
  if (view.inStockroom(piece) && piece.ambiente !== 'normale' && ![...view.products.values()].some((product) => product.ambiente === piece.ambiente && have(product.id))) return false
  return ['su', 'tocca'].every((word) => {
    const others = view.data(piece).get(word)
    return others === undefined || any(codes(others))
  })
}

/** Se vale anche la regola che un anello porta con sé: chi la fa rispettare, e su che cosa (cap. 6 e 7). */
function ruleWorks(node: string, ring: number, have: Have, nodes: Wanted): boolean {
  switch (node) {
    case 'node-surveillance': return CAMERAS.some(have)
    case 'node-music': return ring !== 3 || have(SECOND_FLOOR)
    // SQ-145: una telecamera orientabile, su quel piano
    case 'node-floor-monitoring': return have(TURNING_CAMERA) && (ring === 1 || have(FLOORS[ring - 2]))
    // SV-79: il terzo anello vuole un gruppo di casse automatiche
    case 'node-line-management': return have('role-cashier') || (ring === 3 && have('role-self-checkout-attendant'))
    // SQ-103: i posti fissi
    case 'node-restocking': return AT_CHECKOUTS.some(have)
    case 'node-line-alerts': case 'node-second-checkout': return have('role-cashier')
    case 'node-purchasing-clerk': return nodes.has('node-order-proposal')
    case 'node-staff-manager': return nodes.has('node-shift-proposal')
    case 'node-director': return have('role-staff-manager') && (ring !== 2 || nodes.has('node-automatic-order'))
    case 'node-full-delegation': return have('role-staff-manager')
    default: return true
  }
}

/** Se con questi nodi, oltre al suo, tutto ciò che un anello apre si può usare. */
export function usable(view: View, node: string, ring: number, others: Wanted): boolean {
  const nodes = view.withRequired(together(others, [[node, ring]])), free = view.atStart(), openedBy = view.openedBy()
  const have: Have = (thing) => free.has(thing) || (openedBy.get(thing) ?? []).some((opener) => (nodes.get(opener.node.id) ?? 0) >= opener.number)
  return (view.ring(node, ring)?.opens ?? []).every((thing) => works(view, thing, have)) && ruleWorks(node, ring, have, nodes)
}

export type Choice = readonly [node: string, ring: number]
/** La parola `serve`: servono tutti i gruppi, e di ogni gruppo ne basta uno. */
export const groupsOf = (needs: string): Choice[][] => (needs === '' ? [] : needs.split(',').map((group) => group.split('/').map(wantedOf)))
/** Tutti i modi di prenderne uno per gruppo. */
export const combinations = (groups: readonly Choice[][]): Choice[][] => groups.reduce<Choice[][]>((ways, group) => ways.flatMap((way) => group.map((choice) => [...way, choice])), [[]])
