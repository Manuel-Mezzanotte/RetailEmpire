// Gli stessi arredi di ../it/furniture.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import type { furniture as italian } from '../it/furniture'

export const furniture: typeof italian = {
  'wall-shelf-small': 'One shelf for a single product, in the space of one tile.',
  'wall-shelf-large': 'One long shelf for a single product: it holds many more items, so you restock it less often.',
  'gondola-small': 'Two shelves, one on each side: two different products in the middle of the sales floor.',
  'fridge-single-door': 'Keeps milk, butter and yogurt cold: they can’t go on an ordinary shelf.',
  'fridge-double-door': 'Ten cold shelves behind two doors: up to ten different products.',
  'checkout-compact': 'Customers pay here: the store can’t open without a finished checkout.',
  'storage-rack-small': 'Keeps the goods that don’t fit on the sales floor in the back room, ready to restock.',
  'cold-storage-rack': 'Keeps chilled goods in the back room, ready to restock the fridges.',
}
