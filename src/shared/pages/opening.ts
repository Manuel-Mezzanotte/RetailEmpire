// «Apertura» (SC-133): scende dallo stato del negozio, nella barra in alto.
import type { Time } from '../basics'
import type { Command, Opening } from '../commands'
import type { Can, PageBase } from '../pages'
import type { Saying } from './saying'

export interface OpeningPage extends PageBase {
  readonly page: 'opening'
  readonly says: Saying                                        // la riga dello stato, con fino a quando vale (SC-134): uno dei codici 'shop.…'
  readonly week: readonly (readonly Opening[])[]               // sette giorni, dal lunedì: è il `week` del comando `shop.hours` (PA-57)
  readonly can: Can<'open' | 'close' | 'skip'>                 // di «Apri ora» e «Chiudi ora» c'è solo quello che serve adesso; il motivo di `skip` sta al posto delle ore (PA-85)
  readonly skips: readonly SkipChoice[]                        // le quattro ore di PA-78, la prima è quella di apertura; vuoto se non si può saltare
  readonly tasks: number                                       // quanti lavori ha in lista il proprietario, compreso quello in corso (PA-82)
}
/** Una delle ore a cui si può saltare, e che cosa succede fino ad allora (PA-82). Che cosa si paga arriva con la fase 2: prima non scade niente. */
export interface SkipChoice {
  readonly before: Extract<Command, { readonly do: 'time.skip' }>['before']   // quello del comando `time.skip`
  readonly at: Time                                            // «Salta alle 08:00»
  readonly days: number                                        // fra quanti giorni è: 0 oggi, 1 domani; se non è oggi il pulsante dice il giorno (SC-136)
  readonly passed: boolean                                     // è già passata: è spenta
  readonly crates: number; readonly parcels: number            // i colli e gli arredi che arrivano
  readonly toBuild: number                                     // i pacchi che a quell'ora restano da montare, dopo quelli che il proprietario ha in lista
}
