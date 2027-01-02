// Gli stessi testi di ../it/visit.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { format, plural } from '../format'
import type { visit as italian } from '../it/visit'
import { inside } from '../names'

const { count } = format.en
const PROFILES = {
  student: 'Student', worker: 'Worker', family: 'Family', senior: 'Senior customer', wealthy: 'Big spender', visitor: 'Comes now and then',
  regular: 'Regular customer', techFan: 'Tech fan',
}

export const visit: typeof italian = {
  words: {
    profiles: PROFILES,
    profilesHer: PROFILES,
    family: ({ people }) => `Family of ${count(people)}`,
    visits: ({ visits }) => plural(visits, '1 visit', `${count(visits)} visits`),
    satisfaction: 'Satisfaction',
    patience: 'Patience',
    seeks: 'Looking for',
    coming: 'On the way in',
    browsing: 'Looking around',
    full: { hand: 'Hands are full.', basket: 'The basket is full.', cart: 'The cart is full.' },
    done: 'Finished shopping.',
    toCheckout: 'Going to the checkout',
    inLine: ({ minutes }) => (minutes < 1 ? 'In line' : `In line for ${plural(minutes, '1 minute', `${count(minutes)} minutes`)}`),
    paying: 'Paying',
    goesOut: 'Leaving with the groceries',
    goesOutEmpty: 'On the way out',
    givesUp: 'Leaving',
    finished: 'Visit over',
    causes: {
      parkingFull: 'Parking lot full', traffic: 'Traffic at the entrance', nothingSold: 'Nothing they needed', missing: 'Missing product', price: 'Price too high',
      noBags: 'Out of bags', queue: 'Wait at the checkout', blocked: 'Blocked way', tooFar: 'Too far to walk',
    },
    holds: { hand: 'In hand', basket: 'In the basket', cart: 'In the cart' },
    found: 'Found',
    foundOf: ({ found, wanted }) => `${count(found)} of ${count(wanted)}`,
    budget: 'To spend',
    toTake: 'to pick up',
    missing: { o: 'missing', a: 'missing', i: 'missing', e: 'missing' },
    price: { o: 'too expensive', a: 'too expensive', i: 'too expensive', e: 'too expensive' },
    noRoom: { o: 'doesn’t fit', a: 'doesn’t fit', i: 'don’t fit', e: 'don’t fit' },
    notTaken: { o: 'not taken', a: 'not taken', i: 'not taken', e: 'not taken' },
    similar: 'something similar',
    without: 'does without',
    extra: 'extra',
    list: 'Shopping list',
    thoughts: 'Thoughts',
    thinks: {
      goodPrices: 'Prices look good to me.',
      tooDear: 'This costs too much.',
      notFound: ({ product }) => `I can’t find the ${inside(product)}.`,
      nothingSold: 'There’s nothing I need here.',
      longQueue: 'This line never ends.',
      noBags: 'They’ve run out of bags.',
      foundAll: 'I found everything.',
      wantsBasket: 'I’d buy more with a basket.',
      wantsCart: 'I’d buy more with a cart.',
      noPlants: 'There isn’t a single plant here.',
      noParking: 'Not one free parking space.',
    },
  },
}
