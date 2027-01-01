// La scheda del proprietario (SC-59).
import type { Can, Goods, PageBase } from '../pages'
import type { Saying } from './saying'

export interface OwnerPage extends PageBase {
  readonly page: 'owner'
  readonly says: Saying                                        // che cosa fa: i codici `owner.…`
  readonly holds: readonly Goods[]                             // che cosa ha in mano, un collo per voce: due al massimo (ME-58), dal primo che poserà
  readonly can: Can<'stop' | 'putBack'>                        // «Fermati», se ha un incarico; «Rimetti a posto», se ha in mano della merce. Se no non ci sono
}
