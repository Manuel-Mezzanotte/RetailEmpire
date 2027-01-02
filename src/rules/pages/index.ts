// Le pagine del tablet (docs/tecnica/formati.md, 6): un file per pagina. Guardano la partita e basta.
import type { PageBase, PageRequest } from '../../shared/pages'
import type { State } from '../state'
import { account } from './account'
import { assign } from './assign'
import { bar } from './bar'
import { build } from './build'
import { cart } from './cart'
import { customer } from './customer'
import { dock } from './dock'
import { furniture } from './furniture'
import { ledger } from './ledger'
import { level } from './level'
import { lots } from './lots'
import { notices } from './notices'
import { opening } from './opening'
import { order } from './order'
import { orders } from './orders'
import { owner } from './owner'
import { prices } from './prices'
import { product } from './product'
import { room, rooms } from './rooms'
import { sale } from './sale'
import { sign } from './sign'
import { skipped } from './skipped'
import { stockroom } from './stockroom'
import { tasks } from './tasks'
import { truck } from './truck'
import { wall } from './wall'

/** Una pagina, o `null` se la cosa di cui parla non c'è più. */
export type Page = (state: State, request: PageRequest) => PageBase | null
/** Le pagine costruite. Di una cosa che ha un id si chiede sempre `furniture`: quale scheda è lo dice la risposta. */
const PAGES: ReadonlyMap<string, Page> = new Map<string, Page>([
  ['account', account], ['assign', assign], ['bar', bar], ['build', build], ['cart', cart], ['customer', customer], ['dock', dock], ['furniture', furniture],
  ['ledger', ledger], ['level', level], ['lots', lots], ['rooms', rooms], ['room', room], ['notices', notices], ['opening', opening], ['order', order], ['orders', orders], ['owner', owner], ['prices', prices],
  ['product', product], ['sale', sale], ['sign', sign], ['skipped', skipped], ['stockroom', stockroom], ['tasks', tasks], ['truck', truck], ['wall', wall],
])

export function readPage(state: State, request: PageRequest): PageBase | null {
  const page = PAGES.get(request.page)
  if (!page) throw new Error(`pagine: «${request.page}» non c'è`)
  return page(state, request)
}
