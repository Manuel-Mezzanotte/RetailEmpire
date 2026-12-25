// Come si chiama un arredo: il nome del catalogo più il suo numero, uguale in schede, messaggi e cartelli (CO-123).
import { nameOf, SHORT_NAMES } from '../catalog'
import type { Named } from '../shared/basics'
import type { Language } from './format'

/** «Cassa 1», «Frigorifero a una porta 1», e anche «Scala fissa 1»: la struttura ha un numero come gli arredi. */
export const furnitureName = ({ model, number }: Pick<Named, 'model' | 'number'>, language: Language): string =>
  `${(SHORT_NAMES[model] ?? nameOf(model))[language]} ${number}`
