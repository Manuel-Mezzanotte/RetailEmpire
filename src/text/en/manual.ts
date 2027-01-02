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
      { text: 'Order goods and paper bags', where: 'Products › Order, “Add” on the product and on the bags, under “Supplies”; “Review and pay”, then “Pay”' },
      { text: 'Start the clock', where: 'The triangle at the top, or the space bar' },
      { text: 'Assemble the packages when they arrive', where: 'The package, then “Assemble”' },
      { text: 'Choose what to sell', where: 'The shelving unit, a shelf, then “Add a product”' },
      { text: 'Take the goods to the shelf and the bags to the checkout', where: 'The same shelf, then “Restock”; after that, the checkout and “Restock” again' },
      { text: 'Open the store', where: '“Closed”, at the top, then “Open now”' },
      { text: 'Serve your customers', where: 'The checkout, then “Serve”. After any other job, press it again' },
      { text: 'See how it went', where: 'Your balance, at the top: it opens the day’s statement' },
    ],
  },
  {
    id: 'buy', section: 'Building', question: 'How do I buy furniture?', lines: [
      { text: 'Pick a piece and press “Buy”. Its outline follows the mouse.', goTo: { page: 'build' } },
      { text: 'Green is fine: click to pay. Red isn’t, and the reason is written next to it. Press R to turn it.', goTo: { page: 'build' } },
      { text: 'Click the outline to see when it arrives. It comes as a package: click it and press “Assemble”.', goTo: { page: 'shop' } },
      { text: 'Got three packages? Press “Assemble” on all three: you do them one after the other.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'move', section: 'Building', question: 'Can I move or sell furniture?', lines: [
      { text: 'Yes. Click it and press “Move”: it’s free, and the goods stay on the shelves.', goTo: { page: 'shop' } },
      { text: '“Sell” gives you 30% of what you paid. The goods go to the stockroom or to the loading dock.', goTo: { page: 'shop' } },
      { text: 'While someone is in line at a checkout you can’t: wait until they’ve paid.', goTo: { page: 'checkout' } },
    ],
  },
  {
    id: 'choose', section: 'Building', question: 'Which furniture should I choose?', lines: [
      { text: 'Click a piece of furniture: its page tells you how many items it holds, when it arrives and where it goes.', goTo: { page: 'build' } },
      { text: 'Each shelf holds one product. The more shelves you have, the more different things you sell.', goTo: { page: 'build', show: 'shelving' } },
      { text: 'Milk, yogurt and other chilled goods need a fridge: they can’t go on a normal shelf.', goTo: { page: 'build', show: 'refrigeration' } },
      { text: '“Ambience” tells you how much better a piece makes the store look.', goTo: { page: 'build' } },
    ],
  },
  {
    id: 'windows', section: 'Building', question: 'How do I add a window?', lines: [
      { text: 'Under “Structure”, pick a piece and press “Place”.', goTo: { page: 'build', show: 'structures' } },
      { text: 'Click an exterior wall: the new piece replaces the old one. Each click adds one, and Esc stops.', goTo: { page: 'build', show: 'structures' } },
      { text: 'Changed your mind? Click the piece. “Move” is free, “Demolish” gives you back 80% of what you spent.', goTo: { page: 'shop' } },
      { text: 'You always need an entrance: your only one can be moved, but not demolished.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'paint', section: 'Building', question: 'How do I change the colors?', lines: [
      { text: 'Click a wall and press “Paint”. It’s free.', goTo: { page: 'shop' } },
      { text: 'Choose a color and drag the brush over walls and floor. It counts when you press “Apply”.', goTo: { page: 'shop' } },
      { text: 'To change your store’s name and its two colors, click the sign.', goTo: { page: 'sign' } },
    ],
  },
  {
    id: 'order', section: 'Goods', question: 'How do I order goods?', lines: [
      { text: 'Press “Add” on what you want. You get one crate, with several items inside.', goTo: { page: 'order' } },
      { text: '“Review and pay” tells you what it costs, when it arrives and where it goes. Then press “Pay”.', goTo: { page: 'order' } },
      { text: '“Orders sent” shows how long is left.', goTo: { page: 'orders' } },
      { text: 'You pay delivery on every order: it’s cheaper to order several crates together.', goTo: { page: 'order' } },
    ],
  },
  {
    id: 'shelf', section: 'Goods', question: 'How do I fill a shelf?', lines: [
      { text: 'Click the shelving unit, then a shelf. “Add a product” chooses what goes there.', goTo: { page: 'shop' } },
      { text: 'Once the goods are here, press “Restock”: you carry them yourself.', goTo: { page: 'shop' } },
      { text: 'When they run out, nobody refills it for you. You get a notice when none are left on the sales floor.', goTo: { page: 'shop' } },
      { text: 'Milk, yogurt and other chilled goods go in a refrigerated case.', goTo: { page: 'build', show: 'refrigeration' } },
    ],
  },
  {
    id: 'stockroom', section: 'Goods', question: 'Why do my goods stay outside?', lines: [
      { text: 'They go into the stockroom by themselves if there’s a suitable place. If not, the crates stay at the loading dock, outside the store.', goTo: { page: 'dock' } },
      { text: 'A rack in the back room makes that place. Milk, yogurt and other chilled goods need the refrigerated one.', goTo: { page: 'build', show: 'stockroom' } },
      { text: 'Once it’s assembled, click the loading dock, then “Take to stockroom”. You take in two crates at a time.', goTo: { page: 'dock' } },
      { text: 'Want to keep a place just for rice? Click the rack, choose a module and press “Add a product”.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'modules', section: 'Goods', question: 'How many modules should I leave free?', lines: [
      { text: 'About half. A free module takes any product, in turn: as soon as it’s empty, it’s free again.', goTo: { page: 'stockroom' } },
      { text: 'Give the others to the products you sell fastest. A module with a product waits for it, even when empty.', goTo: { page: 'stockroom' } },
      { text: 'If you assign them all, goods for the other products stay at the loading dock.', goTo: { page: 'dock' } },
    ],
  },
  {
    id: 'reorder', section: 'Goods', question: 'How do I know what to reorder?', lines: [
      { text: 'Look in “Stockroom”: the products to reorder are at the top, with how many crates you need.', goTo: { page: 'stockroom' } },
      { text: 'Press “Order”: those crates go in your cart. You pay for them later, when you like.', goTo: { page: 'stockroom' } },
      { text: 'On a product’s page you choose its minimum and maximum. Once it’s down to the minimum, it’s time to reorder.', goTo: { page: 'stockroom' } },
    ],
  },
  {
    id: 'milk', section: 'Goods', question: 'Does milk expire?', lines: [
      { text: 'No. Nothing expires: what’s left in the evening sells the next day.', goTo: { page: 'stockroom' } },
      { text: 'It can wait as long as you like outside too, at the loading dock.', goTo: { page: 'dock' } },
    ],
  },
  {
    id: 'opening', section: 'Rules', question: 'How do I open the store?', lines: [
      { text: 'Click “Closed”, at the top, then “Open now”. The first time, it’s up to you.', goTo: { page: 'opening' } },
      { text: 'You need an assembled checkout with paper bags in it.', goTo: { page: 'checkout' } },
      { text: 'After that it opens and closes by itself, at the hours you set for each day.', goTo: { page: 'opening' } },
      { text: 'At closing time nobody else comes in. Anyone holding goods goes to the checkout: serve them.', goTo: { page: 'checkout' } },
    ],
  },
  {
    id: 'skip', section: 'Rules', question: 'Can I skip the night?', lines: [
      { text: 'Yes, when the store is closed. Click its status at the top and choose what time to skip to.', goTo: { page: 'opening' } },
      { text: 'Meanwhile your goods arrive, and you do the jobs on your list.', goTo: { page: 'owner' } },
      { text: 'At the end you see what arrived and what you assembled.', goTo: { page: 'opening' } },
    ],
  },
  {
    id: 'prices', section: 'Money', question: 'How do I set prices?', lines: [
      { text: 'Every product already has the suggested price: you can leave it as it is.', goTo: { page: 'prices' } },
      { text: 'To change it, type it and press Enter. It counts right away, on every shelf.', goTo: { page: 'prices' } },
      { text: 'The margin is what you keep from one item, after what it cost you.', goTo: { page: 'prices' } },
    ],
  },
  {
    id: 'account', section: 'Money', question: 'Where did my money go?', lines: [
      { text: 'Click your balance, at the top: the day’s statement shows how much came in, and what you spent it on.', goTo: { page: 'account' } },
      { text: 'A day when you buy goods or furniture is red, and that’s normal. Goods turn back into money when you sell them.', goTo: { page: 'account' } },
      { text: 'Every sale and every expense, one by one, is in the Ledger.', goTo: { page: 'ledger' } },
      { text: 'Further down are your missed sales: who left empty-handed, what they would have spent, and why.', goTo: { page: 'account' } },
    ],
  },
  {
    id: 'serve', section: 'Customers', question: 'Why is nobody paying at the checkout?', lines: [
      { text: 'You have to be at the checkout yourself. Click it, then press “Serve”.', goTo: { page: 'checkout' } },
      { text: 'Go and do another job and you leave the checkout, and you don’t go back by yourself. When you’re done, press “Serve” again.', goTo: { page: 'owner' } },
      { text: 'Without paper bags the checkout stops. If you have some, click it and press “Restock”.', goTo: { page: 'checkout' } },
    ],
  },
  {
    id: 'bags', section: 'Customers', question: 'What are the paper bags for?', lines: [
      { text: 'Without them a checkout stops. Customers don’t pay for them: you do.', goTo: { page: 'checkout' } },
      { text: 'Order a crate: they’re under “Supplies”.', goTo: { page: 'order', show: 'supplies' } },
      { text: 'Once they’re here, click the checkout and press “Restock”.', goTo: { page: 'checkout' } },
      { text: 'Not one left, and no money either? You can still order one crate: your balance goes below zero.', goTo: { page: 'order', show: 'supplies' } },
    ],
  },
  {
    id: 'customers', section: 'Customers', question: 'Why does a customer leave empty-handed?', lines: [
      { text: 'Click them: you see who they are, how much they can spend, what they want and what they found.', goTo: { page: 'shop' } },
      { text: 'If a product is missing or costs too much, some take a similar one and some go without.', goTo: { page: 'prices' } },
      { text: 'If it’s the very thing they need, some leave all their shopping behind.', goTo: { page: 'account' } },
      { text: 'A notice tells you how many found nothing, and the product they wanted most. Order it, and give it a shelf.', goTo: { page: 'order' } },
    ],
  },
  {
    id: 'baskets', section: 'Customers', question: 'What are baskets and carts for?', lines: [
      { text: 'To sell more. A customer carries 4 items by hand, 12 in a basket, and everything in a cart.', goTo: { page: 'build', show: 'customerServices' } },
      { text: 'The basket stand goes on the sales floor. Put it near the entrance: customers take a basket as they come in.', goTo: { page: 'build', show: 'customerServices' } },
      { text: 'The cart row goes outside, in the lot: customers take a cart before they come in.', goTo: { page: 'build', show: 'customerServices' } },
      { text: 'They never run out: one of each is enough. Without them, customers still come in, and buy less.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'tasks', section: 'Game and controls', question: 'Can I line up several jobs?', lines: [
      { text: 'Yes. If you’re already busy, the job you click goes on your list. Up to ten can wait.', goTo: { page: 'owner' } },
      { text: 'The list is above the bottom bar. Click a job to do it now; drag it to change the order.', goTo: { page: 'shop' } },
      { text: '“Serve” always comes last: you stay at the checkout until you click another job, or the store closes.', goTo: { page: 'checkout' } },
      { text: '“Stop”, on your card, clears the list. So does a right click on the floor.', goTo: { page: 'owner' } },
    ],
  },
  {
    id: 'keys', section: 'Game and controls', question: 'Which keys can I use?', lines: [
      { text: 'Space bar: stops the clock and starts it again. Esc: closes whatever is open.', goTo: { page: 'shop' } },
      { text: 'W, A, S, D or the arrows move the view. Q and E turn it, + and − bring it closer or farther.', goTo: { page: 'shop' } },
      { text: '0 shows the whole store, P finds you, M raises the walls, V looks from outside, G shows the grid.', goTo: { page: 'shop' } },
      { text: '1 opens Build, 2 Products, 5 Finance. N opens your notices, O the opening hours, H this manual.', goTo: { page: 'build' } },
    ],
  },
  {
    id: 'outside', section: 'Game and controls', question: 'How do I see the store from outside?', lines: [
      { text: 'Press “Outside”, at the bottom left, or the V key. The building closes, and you see the roof and the front.', goTo: { page: 'shop' } },
      { text: 'From there, click the sign: you can change the store’s name and its two colors.', goTo: { page: 'sign' } },
      { text: 'Press “Outside” again to go back in. Pick up a piece of furniture and you’re back in by yourself.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'sounds', section: 'Game and controls', question: 'Why can’t I hear any sounds?', lines: [
      { text: 'From high up the store is silent. Move closer with the wheel: you’ll hear the checkout, the door, the truck.', goTo: { page: 'shop' } },
      { text: 'You hear voices only where there’s a crowd. Notices you hear from anywhere.', goTo: { page: 'shop' } },
      { text: 'There are seven volumes: a master one, and one for each kind of sound. You choose them.', goTo: { page: 'settings', show: 'sounds' } },
    ],
  },
  {
    id: 'save', section: 'Game and controls', question: 'How do I save my game?', lines: [
      { text: 'It saves itself in slot 1, every 2 minutes and when you leave.', goTo: { page: 'settings' } },
      { text: 'Want to try something? Save in slot 2 first, with “Save here”.', goTo: { page: 'settings' } },
      { text: 'To go back, press “Load” on that slot.', goTo: { page: 'settings' } },
    ],
  },
  {
    id: 'computers', section: 'Game and controls', question: 'Can I play on two computers?', lines: [
      { text: 'Yes, one at a time. Sign in with the same account, and you’ll find the same game.', goTo: { page: 'settings', show: 'account' } },
      { text: 'Still open on the other one? Press “Continue here”: you start from the last save, and the other one stops.', goTo: { page: 'settings' } },
      { text: 'Before you switch computers, press “Exit”: that way everything is saved.', goTo: { page: 'settings' } },
    ],
  },
]
