// Le stesse frasi di ../it/reasons.ts, in inglese. Le parole del gioco si traducono sempre allo stesso modo: tests/text/words.ts.
import { nameOf } from '../../catalog'
import type { Named } from '../../shared/basics'
import type { Remedy } from '../../shared/notices'
import { format, plural } from '../format'
import { furnitureName, isInHand } from '../names'
import type { ReasonTexts } from '../sentences'
import { entry } from './entry'

const { money, count, hour } = format.en, newGame = entry.newGame.refusals
const furniture = (named: Named): string => furnitureName(named, 'en')
const andOthers = (others: number): string => (others > 0 ? ` and ${count(others)} more` : '')
const noRoomFor = (units: number): string => `No room for ${plural(units, '1 item', `${count(units)} items`)}`
function whereBags(bags: Remedy): string {
  switch (bags.then) {
    case 'coming': return bags.who === undefined ? 'you’re already bringing them' : `${bags.who} is bringing them`
    case 'restock': return 'they’re in the back room, restock the checkout'
    case 'aboard': return 'they’re on the truck, make room'
    case 'arrives': return `they arrive at ${hour(bags.at)}`
    case 'order': return 'order a crate'
  }
}

export const reasons: ReasonTexts = {
  // la posa: CO-54
  'place.notYours': 'This land isn’t yours',
  'place.wrongRoom': ({ needs }) => ({
    sales: 'Goes on the sales floor',
    back: 'Goes in the back room',
    backGround: 'Goes in the back room, on the ground floor',
    outside: 'Goes outdoors',
    inside: 'Goes inside the building',
    dockWall: 'Goes in the loading dock, against the back room wall',
    dockClear: 'The loading dock stays clear',
  }[needs]),
  'place.noFloor': 'There’s no floor here',
  'place.taken': ({ by }) => {
    if (by === 'dock') return 'Already here: Crate spots'
    return `Already here: ${by === 'column' ? nameOf('structure-column').en : furniture(by)}`
  },
  'place.wallBetween': 'There’s a wall in between',
  'place.needsSupport': ({ support }) => ({
    wall: 'Goes on a solid wall',
    window: 'Goes on a storefront window',
    entrance: 'Goes above an entrance',
    checkout: 'Goes on a checkout',
    shelf: 'Goes on a shelving unit',
    table: 'Goes on a table or a sink',
    backTable: 'Goes on a table or a workstation in the back room',
    desk: 'Goes on a desk',
    anyTop: 'Goes on a checkout, a table or a desk',
    aboveCheckout: 'Goes above a checkout',
    aboveFresh: 'Goes above a fresh food display',
    lane: 'Goes on a lane or on the road',
    roadIn: 'Goes along the road, with the arrow pointing in',
    roadOut: 'Goes along the road, with the arrow pointing out',
  }[support]),
  'place.doorBlocked': 'Door blocked',
  'place.landingBlocked': (data) => `Keep the landing clear: ${furniture(data.furniture)}`,
  'place.noFront': ({ side, furniture: lacking, others }) =>
    `No room left ${{ front: 'in front', back: 'behind', around: 'on any side' }[side]}${isInHand(lacking) ? '' : `: ${furniture(lacking)}${andOthers(others)}`}`,
  'place.closesWay': ({ to, others }) => {
    if (to === 'entrance') return 'Blocks the way to the entrance'
    if (to === 'dock') return 'Blocks the way to the loading dock'
    return isInHand(to) ? 'There’s no way to get here' : `Blocks the way to: ${furniture(to)}${andOthers(others)}`
  },
  'place.linesMeet': (data) => `The line here would run into another one: ${furniture(data.furniture)}`,
  'place.truckBlocked': 'The truck can no longer reach the loading dock',
  'place.carBlocked': (data) => `Blocks the way to: ${furniture(data.furniture)}`,
  'place.tooMany': ({ max }) => `You’ve reached the limit of ${count(max)} pieces of furniture`,

  // per ogni comando
  'money.short': ({ missing }) => `You need ${money(missing)} more`,
  'cost.changed': ({ now }) => `The amount has changed: it’s now ${money(now)}`,
  gone: 'It’s not there anymore',
  notReady: (data) => `${furniture(data.furniture)}: not assembled yet`,

  // struttura, spostamenti e vendite: CO-80
  'wall.needsOuter': 'Goes on an exterior wall',
  'wall.tooShort': 'The wall is too short here',
  'wall.closesBuilding': 'Exterior walls enclose the building',
  'wall.lastEntrance': 'You need at least one entrance',
  'wall.same': ({ piece }) => `Already here: ${nameOf(piece).en}`,
  'wall.first': ({ piece, door }) => `Remove this first: ${door ? { entrance: 'Entrance', loading: 'Loading door' }[door] : nameOf(piece).en}`,
  'lot.apart': 'It has to touch your land',
  'room.apart': 'It has to touch the room you’re enlarging',
  'building.apart': 'It has to touch the building',
  'building.already': 'The building is already here',
  'building.notEmpty': 'Clear this part first',
  'building.splits': 'This would split the building in two',
  'room.customers': 'There are customers in this room',
  'room.cannotHold': ({ use, ...data }) => `Can’t go ${{ sales: 'on the sales floor', back: 'in the back room' }[use]}: ${furniture(data.furniture)}`,
  'dock.needsDoor': 'The loading dock has to touch a back room door',
  'paint.outdoors': 'Outside, only the walls can be painted',
  'use.busy': 'It’s in use: wait until it’s free',
  'use.queue': 'Finish serving the line first',
  'sell.onTheWay': 'It’s still on its way',
  'sell.lastCheckout': 'Close the store first',
  'sell.noRoom': ({ units }) => noRoomFor(units),
  'sell.neededAt': ({ at }) => `Needed for the ${hour(at)} delivery`,
  'sell.holds': (data) => `Remove this first: ${furniture(data.furniture)}`,

  // merce: ME-102
  'order.noRoom': ({ crates }) => `No room for ${plural(crates, '1 crate', `${count(crates)} crates`)}`,
  'shelf.neededAt': ({ at }) => `Needed for the ${hour(at)} delivery`,
  'shelf.wrongShape': ({ product }) => `Can’t go here: ${nameOf(product).en}`,
  'shelf.needs': ({ keeps }) => ({ cold: 'Needs a refrigerated unit', frozen: 'Needs a freezer unit' }[keeps]),
  'shelf.only': ({ keeps }) => ({ cold: 'Only refrigerated products go here', frozen: 'Only frozen products go here' }[keeps]),
  'shelf.tooBig': 'Not even one item fits here',
  'shelf.tooTall': 'There isn’t enough height here',
  'restock.full': 'Everything is already full',
  'restock.nothing': ({ product, arrives }) =>
    `${nameOf(product).en}: ${arrives === undefined ? 'nothing to bring' : `arriving at ${hour(arrives)}`}`,
  'restock.aboard': ({ product }) => `${nameOf(product).en}: still on the truck, make room and it comes off`,
  'rack.needed': ({ product, keeps }) => `${nameOf(product).en}: it needs a ${{ normal: 'storage rack', cold: 'refrigerated rack', frozen: 'walk-in freezer' }[keeps]}`,
  'takeBack.noRoom': ({ units }) => noRoomFor(units),
  'takeBack.nothing': 'There’s nothing to take back here',
  'store.nothing': 'There’s nothing at the loading dock',
  'putBack.nothing': 'You’re not carrying anything',

  // la lista dei lavori: PA-128
  'work.listed': 'Queued',
  'work.full': 'The list is full',

  // strada, apertura e salto: PA-38, PA-64, PA-85
  'walk.noWay': 'You can’t get there from here.',
  'open.nothing': 'To open, you need a checkout and paper bags.',
  'open.noCheckout': 'To open, you need a checkout that’s ready.',
  'open.noBags': (bags) => `To open, you need paper bags: ${whereBags(bags)}.`,
  'skip.open': 'Close the store first.',
  'skip.noOpening': 'No opening scheduled.',
  'skip.always': 'You’re open 24 hours a day: there’s no next opening. Press “Open now”.',
  'skip.passed': 'That time has already passed.',
  'skip.closing': ({ customers }) =>
    plural(customers, 'There’s still 1 customer in the store.', `There are still ${count(customers)} customers in the store.`),

  // il nome del negozio, come in «Nuova partita»: PA-19
  'name.malformed': () => newGame.nameMalformed,
  'name.notOnSign': ({ signs }) => newGame.notOnSign({ signs: signs.join(' ') }),

  // prezzi: SO-04
  'price.range': ({ min, max }) => `The price goes from ${money(min)} to ${money(max)}`,

  // la scorta in magazzino: ME-69
  'stock.range': ({ which, from, to }) => `The ${{ min: 'minimum', max: 'maximum' }[which]} goes from ${count(from)} to ${count(to)}`,
}
