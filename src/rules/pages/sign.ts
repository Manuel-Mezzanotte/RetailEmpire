// La scheda dell'insegna (SC-64): il simbolo si legge, il nome e i due colori si cambiano.
import type { PageRequest } from '../../shared/pages'
import type { SignPage } from '../../shared/pages/sign'
import { whyNotName } from '../commands/shop-name'
import type { State } from '../state'

export function sign({ now, shop: { name, symbol, main, second } }: State, { name: typed }: PageRequest): SignPage {
  return { page: 'sign', at: now, name, symbol, main, second, can: { name: typed === undefined ? null : whyNotName(typed) } }
}
