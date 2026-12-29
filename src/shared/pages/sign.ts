// La scheda dell'insegna (SC-64). Ce n'è una sola, quindi si chiede senza `of`; con `name`, il nome che si sta scrivendo.
import type { Tint } from '../basics'
import type { Can, PageBase } from '../pages'

export interface SignPage extends PageBase {
  readonly page: 'sign'
  readonly name: string                                        // quello di adesso, già a posto. Si cambia gratis e quando si vuole, con `shop.name` (PA-26)
  readonly symbol: number                                      // si legge e basta (PA-26)
  readonly main: Tint; readonly second: Tint                   // due di COMPANY_TINTS, diversi fra loro (PA-21). Si cambiano gratis e quando si vuole, con `shop.colors`
  readonly can: Can<'name'>                                    // perché il nome della domanda non va bene (PA-19): spegne «Fatto». `null` se va bene, o se non se ne sta scrivendo uno
}
