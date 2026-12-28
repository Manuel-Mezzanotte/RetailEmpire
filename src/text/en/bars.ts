// Gli stessi testi di ../it/bars.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format, plural } from '../format'
import type { bars as italian } from '../it/bars'

const { money, count, outOf, hour, weekday, duration } = format.en

export const bars: typeof italian = {
  sections: {
    buttons: { build: 'Build', products: 'Products', finance: 'Finance', settings: 'Settings' },
  },
  top: {
    buttons: { pause: 'Pause', resume: 'Resume' },
    words: {
      level: ({ level }) => `Level ${count(level)}`,
      xp: ({ xp, needed }) => `${outOf(xp, needed)} XP`,
      points: ({ points }) => `${count(points)} DP`,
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
    buttons: { open: 'Open now', close: 'Close now' },
  },
  view: {
    buttons: { walls: 'Walls', owner: 'You', all: 'Whole store' },
  },
  placing: {
    buttons: { turn: 'Turn', grid: 'Grid' },
    words: {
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
