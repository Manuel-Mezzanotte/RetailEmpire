// Le stesse voci di ../it/manual.ts, in inglese e nello stesso ordine. Qui non basta il controllo dei tipi: se ne manca una si ferma la prova.
import type { manualPage as italian } from '../it/manual'
import type { ManualEntry } from '../sentences'

export const manualPage: typeof italian = {
  buttons: { goThere: 'Take me there' },
  words: { sections: 'Topics', questions: 'Questions', search: 'Search the manual', nothing: 'Nothing here has that word.' },
}

export const manual: readonly ManualEntry[] = [
  {
    id: 'first-steps', section: 'First steps', question: 'Where do I start?', lines: [
      { text: 'Buy a checkout', where: 'Build › Checkouts, “Buy”, then a spot where the outline is green' },
      { text: 'Buy a shelving unit', where: 'Build › Shelves, the same way' },
      { text: 'Order goods and paper bags', where: 'Products › Order, “+1 crate” on the product and on the bags, under “Supplies”; “Review and pay”, then “Pay”' },
      { text: 'Start the clock', where: 'The triangle at the top, or the space bar' },
      { text: 'Assemble the packages when they arrive', where: 'The package, then “Assemble”' },
      { text: 'Choose what to sell', where: 'The shelving unit, a shelf, then “Assign product”' },
      { text: 'Take the goods to the shelf and the bags to the checkout', where: 'The same shelf, then “Restock”; after that, the checkout and “Restock” again' },
      { text: 'Open the store', where: '“Closed”, at the top, then “Open now”' },
      { text: 'Serve your customers', where: 'The checkout, then “Serve”. After any other job, press it again' },
      { text: 'See how it went', where: 'Your balance, at the top: it opens the day’s statement' },
    ],
  },
  {
    id: 'stockroom', section: 'Goods', question: 'Why do my goods stay outside?', lines: [
      { text: 'They go into the stockroom by themselves if there’s a suitable place. If not, the crates stay at the loading dock, outside the store.', goTo: { page: 'dock' } },
      { text: 'A rack in the back room makes that place. Milk, yogurt and other chilled goods need the refrigerated one.', goTo: { page: 'build', show: 'stockroom' } },
      { text: 'Once it’s assembled, click the loading dock, then “Take to stockroom”. You take in one crate at a time.', goTo: { page: 'dock' } },
      { text: 'Want to keep a place just for olive oil? Click the rack, choose a module and press “Assign product”.', goTo: { page: 'stockroom' } },
    ],
  },
  {
    id: 'serve', section: 'Customers', question: 'Why is nobody paying at the checkout?', lines: [
      { text: 'You have to be at the checkout yourself. Click it, then press “Serve”.', goTo: { page: 'checkout' } },
      { text: 'Go and do another job and you leave the checkout, and you don’t go back by yourself. When you’re done, press “Serve” again.', goTo: { page: 'owner' } },
      { text: 'Without paper bags the checkout stops. Order a crate of them: they’re under “Supplies”.', goTo: { page: 'order', show: 'supplies' } },
      { text: 'Once the bags are here, click the checkout and press “Restock”.', goTo: { page: 'checkout' } },
    ],
  },
]
