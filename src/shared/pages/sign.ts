// La scheda dell'insegna (SC-64). Ce n'è una sola, quindi si chiede senza `of`.
import type { Tint } from '../basics'
import type { PageBase } from '../pages'

export interface SignPage extends PageBase {
  readonly page: 'sign'
  readonly name: string; readonly symbol: number               // si leggono e basta (PA-26)
  readonly main: Tint; readonly second: Tint                   // due di COMPANY_TINTS, diversi fra loro (PA-21). Si cambiano gratis e quando si vuole, con `shop.colors`
}
