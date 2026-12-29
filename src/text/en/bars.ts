// Gli stessi testi di ../it/bars.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { dayOf } from '../../shared/slots'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import type { bars as italian } from '../it/bars'

const { money, count, outOf, hour, clock, weekday, duration } = format.en
const WORK = { build: 'Assemble', restock: 'Restock', restockProduct: 'Restock all', takeBack: 'Take back to stockroom', putBack: 'Put away', store: 'Take to stockroom', serve: 'Serve' } as const
const isFar = (at: number, now: number): boolean => at - now >= 1_440_000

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
      slots: 'Set hours',
      always: '24 hours',
      addSlot: 'Add a time slot',
      copy: 'Copy to all days',
      skip: ({ at, days }) => `Skip to ${days === 0 ? '' : `${days === 1 ? 'tomorrow' : weekday(dayOf(at))}, `}${hour(at)}`,
      cannotSkip: 'Skip',
    },
    words: {
      hours: 'Opening hours',
      day: ({ day }) => weekday(day),
      closed: 'closed',
      always: '24 hours',
      slot: ({ from, to }) => `${clock(from)}–${clock(to)}`,
      from: 'From',
      to: 'to',
      remove: ({ from, to }) => `Remove ${clock(from)}–${clock(to)}`,
      skipTo: 'Skip to',
      arriving: ({ crates, parcels }) =>
        `Meanwhile, ${[crates > 0 && plural(crates, '1 crate', `${count(crates)} crates`), parcels > 0 && plural(parcels, '1 piece of furniture', `${count(parcels)} pieces of furniture`)].filter(Boolean).join(' and ')} ${plural(crates + parcels, 'arrives', 'arrive')}.`,
      toBuild: ({ toBuild }) => plural(toBuild, '1 package is still to be assembled.', `${count(toBuild)} packages are still to be assembled.`),
      tasks: ({ tasks }) => plural(tasks, 'There’s 1 job on the list.', `There are ${count(tasks)} jobs on the list.`),
      until: ({ at, now }) => `Until ${isFar(at, now) ? `${weekday(dayOf(at))} ` : ''}${hour(at)}`,
      arrived: 'Arrived',
      built: 'Assembled',
      nothing: 'Nothing happened in the meantime.',
    },
  },
  view: {
    buttons: { walls: 'Walls', owner: 'You', all: 'Whole store' },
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
      instead: ({ piece, back }) => `Replaces: ${nameOf(piece).en}, ${back === 0 ? 'nothing back' : `you get ${money(back)} back`}`,
      placed: ({ placed, spent }) => `${plural(placed, '1 piece', `${count(placed)} pieces`)} placed, ${money(spent)} spent`,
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
      onShelf: ({ product, units, holds }) => `${nameOf(product).en} ${count(units)} of ${count(holds)}`,
      inLine: ({ line }) => `${count(line)} in line`,
      onTheWay: 'on its way',
      toBuild: 'to assemble',
      crates: ({ crates }) => `Loading dock · ${plural(crates, '1 crate', `${count(crates)} crates`)}`,
      truck: ({ aboard }) => (aboard ? `Truck · ${plural(aboard, '1 crate', `${count(aboard)} crates`)} on board` : 'Truck'),
    },
  },
}
