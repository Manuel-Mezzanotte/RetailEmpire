// La scheda del proprietario (SC-59).
import type { Can, Goods, PageBase } from '../pages'
import type { Saying } from './saying'

export interface OwnerPage extends PageBase {
  readonly page: 'owner'
  readonly says: Saying                                        // che cosa fa: i codici `owner.…`
  readonly holds: readonly Goods[]                             // che cosa ha in mano: un prodotto solo, finché non c'è un carrello (ME-59)
  readonly can: Can<'stop' | 'putBack'>                        // «Fermati», se ha un incarico; «Rimetti a posto», se ha in mano della merce. Se no non ci sono
}
