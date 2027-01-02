// I dati con cui si provano le frasi dei rifiuti. Un codice nuovo senza il suo esempio non passa il controllo dei tipi.
import type { Named } from '@/shared/basics'
import type { Reasons, Support } from '@/shared/reasons'
import type { SpokenReason } from '@/text'

type Examples = { readonly [C in SpokenReason['code']]: readonly Reasons[C][] }

const named = (model: string, number: number): Named => ({ id: 1_000 + number, model, number })
const CHECKOUT = named('checkout-compact', 1)
/** Quello che si ha in mano: non è ancora nato, e ha il numero che prenderebbe. */
const IN_HAND: Named = { id: 0, model: 'fridge-double-door', number: 3 }
/** Le 14:00 del giorno 34: un istante conta i minuti dal giorno 1, non dalla mezzanotte. */
const TWO_PM = 33 * 1_440_000 + 14 * 60_000
/** Le 10:40 dello stesso giorno. */
const BAGS_ARRIVE = 33 * 1_440_000 + 10 * 60_000 + 40 * 1_000

const PLACES = ['sales', 'back', 'backGround', 'outside', 'inside', 'dockWall', 'dockClear'] as const
const SUPPORTS = [
  'wall', 'window', 'entrance', 'checkout', 'shelf', 'table', 'backTable', 'desk', 'anyTop', 'aboveCheckout', 'aboveFresh', 'lane', 'roadIn', 'roadOut',
] as const satisfies readonly Support[]

/** Con questi dati le frasi italiane sono, parola per parola, quelle dei capitoli. */
export const reasons: Examples = {
  'place.notYours': [{}],
  'place.wrongRoom': PLACES.map((needs) => ({ needs })),
  'place.noFloor': [{}],
  'place.taken': [{ by: named('fridge-single-door', 1) }, { by: 'dock' }],
  'place.wallBetween': [{}],
  'place.needsSupport': SUPPORTS.map((support) => ({ support })),
  'place.doorBlocked': [{}],
  'place.landingBlocked': [{ furniture: named('structure-stairs', 1) }],
  'place.noFront': [
    { furniture: CHECKOUT, side: 'front', others: 0 }, { furniture: CHECKOUT, side: 'back', others: 0 },
    { furniture: named('clothes-rail-round', 1), side: 'around', others: 0 }, { furniture: IN_HAND, side: 'back', others: 0 },
  ],
  'place.closesWay': [{ to: CHECKOUT, others: 3 }, { to: IN_HAND, others: 0 }, { to: 'entrance', others: 0 }, { to: 'dock', others: 0 }],
  'place.linesMeet': [{ furniture: CHECKOUT }],
  'place.truckBlocked': [{}],
  'place.carBlocked': [{ furniture: named('parking-space', 5) }],
  'place.tooMany': [{ max: 1_500 }],
  'money.short': [{ missing: 12_000 }, { missing: 590 }],
  'cost.changed': [{ now: 13_550 }],
  gone: [{}],
  notReady: [{ furniture: named('fridge-single-door', 1) }],
  'wall.needsOuter': [{}],
  'wall.tooShort': [{}],
  'wall.closesBuilding': [{}],
  'wall.lastEntrance': [{}],
  'wall.same': [{ piece: 'structure-window' }],
  'wall.first': [{ piece: 'structure-wall-with-window' }, { piece: 'structure-door', door: 'entrance' }],
  'lot.apart': [{}],
  'room.apart': [{}],
  'building.apart': [{}],
  'building.already': [{}],
  'building.notEmpty': [{}],
  'building.splits': [{}],
  'room.customers': [{}],
  'room.cannotHold': [{ use: 'back', furniture: CHECKOUT }],
  'dock.needsDoor': [{}],
  'paint.outdoors': [{}],
  'use.busy': [{}],
  'use.queue': [{}],
  'sell.onTheWay': [{}],
  'sell.lastCheckout': [{}],
  'sell.noRoom': [{ units: 12 }],
  'sell.neededAt': [{ at: TWO_PM }],
  'sell.holds': [{ furniture: named('tabletop-plant', 1) }],
  'order.noRoom': [{ crates: 3, fits: 9 }],
  'shelf.neededAt': [{ at: TWO_PM }],
  'shelf.wrongShape': [{ product: 'apples' }],
  'shelf.needs': [{ keeps: 'cold' }, { keeps: 'frozen' }],
  'shelf.only': [{ keeps: 'cold' }, { keeps: 'frozen' }],
  'shelf.tooBig': [{}],
  'shelf.tooTall': [{}],
  'restock.full': [{}],
  'restock.nothing': [{ product: 'fresh-milk' }, { product: 'fresh-milk', arrives: TWO_PM }],
  'restock.aboard': [{ product: 'fresh-milk' }],
  'rack.needed': [{ product: 'fresh-milk', keeps: 'cold' }, { product: 'penne', keeps: 'normal' }],
  'takeBack.noRoom': [{ units: 20 }],
  'takeBack.nothing': [{}],
  'store.nothing': [{}],
  'putBack.nothing': [{}],
  'work.listed': [{}],
  'work.full': [{}],
  'walk.noWay': [{}],
  'open.nothing': [{}],
  'open.noCheckout': [{}],
  'open.noBags': [{ then: 'coming' }, { then: 'coming', who: 'Luca' }, { then: 'restock' }, { then: 'aboard' }, { then: 'arrives', at: BAGS_ARRIVE }, { then: 'order' }],
  'skip.open': [{}],
  'skip.noOpening': [{}],
  'skip.always': [{}],
  'skip.passed': [{}],
  'skip.closing': [{ customers: 3 }],
  'name.malformed': [{ is: 'short' }],
  'name.notOnSign': [{ signs: ['@'] }],
  'price.range': [{ min: 1, max: 1_600 }],
  'stock.range': [{ which: 'max', from: 20, to: 1_000 }, { which: 'min', from: 0, to: 60 }],
}

/** Altri casi, che i capitoli non scrivono: uno solo invece di tanti, e una colonna al posto di un arredo. */
export const moreReasons: Partial<Examples> = {
  'place.taken': [{ by: 'column' }],
  'place.noFront': [{ furniture: CHECKOUT, side: 'front', others: 1 }, { furniture: IN_HAND, side: 'front', others: 0 }, { furniture: IN_HAND, side: 'around', others: 0 }],
  'place.closesWay': [{ to: CHECKOUT, others: 1 }, { to: CHECKOUT, others: 0 }],
  'money.short': [{ missing: 100 }],
  'wall.first': [{ piece: 'structure-door', door: 'loading' }, { piece: 'structure-interior-door' }],
  'room.cannotHold': [{ use: 'sales', furniture: named('storage-rack-small', 1) }],
  'sell.noRoom': [{ units: 1 }],
  'order.noRoom': [{ crates: 1, fits: 0 }],
  'takeBack.noRoom': [{ units: 1 }],
  'skip.closing': [{ customers: 1 }],
}

/** Ogni esempio come un motivo intero, con il suo codice. */
export const spoken = (examples: Partial<Examples>): readonly SpokenReason[] =>
  Object.entries(examples).flatMap(([code, list]) => list.map((data) => ({ code, ...data }) as SpokenReason))
