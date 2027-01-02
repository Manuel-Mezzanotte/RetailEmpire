// Come si chiama un arredo: il nome del catalogo più il suo numero, uguale in schede, messaggi e cartelli (CO-123).
import { nameOf, SHORT_NAMES } from '../catalog'
import type { CatalogId, Named } from '../shared/basics'
import type { Language } from './format'

/** «Cassa 1», «Frigorifero a una porta 1», e anche «Scala fissa 1»: la struttura ha un numero come gli arredi. */
export const furnitureName = ({ model, number }: Pick<Named, 'model' | 'number'>, language: Language): string =>
  `${(SHORT_NAMES[model] ?? nameOf(model))[language]} ${number}`

/**
 * Se è l'arredo che si ha in mano, non ancora comprato: ha `id` 0 (docs/tecnica/formati.md, 3). In un rifiuto non si nomina: la scritta sta
 * già accanto alla sua sagoma, e chi legge «Cassa 3» la cercherebbe nel negozio, dove non c'è.
 */
export const isInHand = ({ id }: Named): boolean => id === 0

/** Il nome inglese di una cosa in mezzo a una frase: «fresh milk». In italiano serve anche l'articolo: it/endings.ts. */
export const inside = (id: CatalogId): string => nameOf(id).en.replace(/^\p{Lu}(?=\p{Ll})/u, (first) => first.toLowerCase())
