// Gli stessi testi di ../it/bars.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { dayOf } from '../../shared/slots'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import type { bars as italian } from '../it/bars'

const { money, count, outOf, hour, clock, weekday, duration } = format.en
const WORK = { build: 'Assemble', restock: 'Restock', restockProduct: 'Restock all', takeBack: 'Take back to stockroom', putBack: 'Put away', store: 'Take to stockroom', serve: 'Serve' } as const
const isFar = (at: number, now: number): boolean => at - now >= 1_440_000
/** Quanto torna di un muro che si copre (CO-128). */
const comesBack = (back: number): string => (back === 0 ? 'nothing back' : `you get ${money(back)} back`)

export const bars: typeof italian = {
  sections: {
    buttons: { build: 'Build', products: 'Products', finance: 'Finance', settings: 'Settings', manual: 'Manual' },
  },
  top: {
    buttons: { pause: 'Pause', resume: 'Resume' },
    info: {
      points: 'You get some at every level, and save them up for the development tree.',
    },
    words: {
      level: ({ level }) => `Level ${count(level)}`,
      xp: ({ xp, needed }) => `${outOf(xp, needed)} XP`,
      points: ({ points }) => `${count(points)} DP`,
      pointsAre: 'Development points',
      reached: ({ level }) => `Level ${count(level)}`,
      received: ({ points }) => plural(points, '+1 development point', `+${count(points)} development points`),
      time: ({ minute, day }) => `${weekday(day)} ${hour(minute)}`,
      day: ({ day }) => `day ${count(day)}`,
      year: ({ year }) => `year ${count(year)}`,
      paused: 'Paused',
      begin: 'Press Space to start',
      open: 'Open',
      closing: 'Closing',
      closed: 'Closed',
    },
  },
  opening: {
    buttons: {
      open: 'Open now',
      close: 'Close now',
      closed: 'Closed',
      always: '24 hours',
      copy: 'Copy to all days',
      addClosure: 'Add a break',
      addHours: 'Set hours',
      join: 'Remove',
      skip: ({ at, days }) => `Skip to ${days === 0 ? '' : `${days === 1 ? 'tomorrow' : weekday(dayOf(at))}, `}${hour(at)}`,
      cannotSkip: 'Skip',
    },
    refusals: {
      earliest: 'It can’t be any earlier.',
      latest: 'It can’t be any later.',
      lastSlot: 'To close for the whole day, press “Closed”.',
      noClosure: 'There’s no room for another break.',
    },
    words: {
      opensDay: ({ day }) => `Reopens ${day === null ? 'today' : weekday(day)}`,
      closesDay: ({ day }) => `Closes ${day === null ? 'today' : weekday(day)}`,
      atHour: ({ at }) => `at ${hour(at)}`,
      atMidnight: 'at midnight',
      untilPress: 'Until you press',
      pressOpen: '“Open now”',
      pressClose: '“Close now”',
      firstTime: 'The first time',
      byHand: 'you open it',
      notNow: 'For now it',
      canOpen: 'can’t open',
      week: 'Week',
      day: ({ day }) => weekday(day),
      shortDay: ({ day }) => weekday(day).slice(0, 3),
      closed: 'Closed',
      open: 'Open',
      slot: ({ from, to }) => `${clock(from)}–${clock(to)}`,
      openFor: ({ time }) => `Open ${duration(time)}`,
      closedFor: ({ time }) => `Closed ${duration(time)}`,
      step: ({ at, opens, later }) => `${opens ? 'Opens' : 'Closes'} at ${clock(at)}: half an hour ${later ? 'later' : 'earlier'}`,
      remove: ({ from, to }) => `Remove the hours ${clock(from)}–${clock(to)}`,
      join: ({ from, to }) => `Remove the break ${clock(from)}–${clock(to)}`,
      skipTo: 'Skip to',
      arriving: ({ crates, parcels }) =>
        `${[crates > 0 && plural(crates, '1 crate', `${count(crates)} crates`), parcels > 0 && plural(parcels, '1 package', `${count(parcels)} packages`)].filter(Boolean).join(' and ')} arriving`,
      noArrivals: 'No arrivals',
      toBuild: ({ toBuild }) => plural(toBuild, '1 package to assemble', `${count(toBuild)} packages to assemble`),
      tasks: ({ tasks }) => plural(tasks, '1 job on the list', `${count(tasks)} jobs on the list`),
      noTasks: 'No jobs',
      until: ({ at, now }) => `Until ${isFar(at, now) ? `${weekday(dayOf(at))} ` : ''}${hour(at)}`,
      arrived: 'Arrived',
      built: 'Assembled',
      nothing: 'Nothing happened in the meantime.',
    },
  },
  view: {
    buttons: { walls: 'Walls', outside: 'Outside', owner: 'You', all: 'Whole store' },
  },
  placing: {
    buttons: { turn: 'Turn', grid: 'Grid' },
    words: {
      shift: 'Shift',
      more: 'One more',
      price: ({ price, after }) => `${money(price)}, ${money(after)} left`,
      another: ({ price, after }) => `Buying another: ${money(price)}, ${money(after)} left`,
      arrives: ({ delivery, building }) => `Arrives in ${duration(delivery)}, then ${duration(building)} to assemble`,
      free: 'Free',
      atOnce: 'Ready as soon as you pay',
      shortCheckout: 'Not enough left for a checkout',
      shortGoods: 'Not enough left for your first goods',
      shortBags: 'Not enough left for paper bags',
    },
  },
  /** La lista dei lavori del proprietario (SC-231). */
  walls: {
    buttons: { done: 'Done' },
    words: {
      label: 'Wall pieces',
      instead: ({ pieces, back }) => `Replaces: ${[...new Set(pieces)].map((piece) => nameOf(piece).en).join(' and ')}, ${comesBack(back)}`,
      insteadMany: ({ count: many, back }) => `Replaces: ${count(many)} pieces, ${comesBack(back)}`,
      placed: ({ placed, spent }) => `${plural(placed, '1 piece', `${count(placed)} pieces`)} placed, ${money(Math.abs(spent))} ${spent < 0 ? 'back' : 'spent'}`,
    },
  },
  paint: {
    buttons: {
      piece: 'One piece', whole: 'Room',
      walls: 'Walls', floor: 'Floor',
      dropper: 'Copy',
      apply: 'Apply', original: 'Original colors',
    },
    info: { how: 'Drag the brush over walls or floors, then press “Apply”. From outside, “Room” means the whole outside of the store.' },
    words: {
      name: 'Paint',
      what: 'What to paint',
      part: 'Which part',
      all: 'Tints',
      company: 'Your colors',
      original: 'Original color',
      free: 'free',
      tints: {
        0: 'White', 1: 'Cream', 2: 'Sand', 3: 'Light gray', 4: 'Gray', 5: 'Charcoal', 6: 'Light wood', 7: 'Dark wood',
        8: 'Powder pink', 9: 'Peach', 10: 'Light yellow', 11: 'Sage green', 12: 'Aqua', 13: 'Sky blue', 14: 'Lilac', 15: 'Taupe',
        16: 'Brick red', 17: 'Orange', 18: 'Yellow', 19: 'Grass green', 20: 'Teal', 21: 'Blue', 22: 'Raspberry', 23: 'Purple',
      },
    },
  },
  tasks: {
    words: {
      list: 'Jobs in the list',
      // le parole sono quelle dei pulsanti che li danno (SC-58)
      task: ({ work, on }) => [WORK[work], on && ('product' in on ? nameOf(on.product).en : furnitureName(on, 'en'))].filter(Boolean).join(': '),
      drop: 'Remove from the list',
    },
  },
  pointer: {
    words: {
      onShelf: ({ product, units, holds }) => `${nameOf(product).en} ${count(units)}\u00a0of\u00a0${count(holds)}`,
      inLine: ({ line }) => `${count(line)} in line`,
      onTheWay: 'on its way',
      toBuild: 'to assemble',
      crates: ({ crates }) => `Loading dock · ${plural(crates, '1 crate', `${count(crates)} crates`)}`,
      truck: ({ aboard }) => (aboard ? `Truck · ${plural(aboard, '1 crate', `${count(aboard)} crates`)} on board` : 'Truck'),
    },
  },
}
