// Come si chiama un arredo in un messaggio (CO-123): il nome del catalogo e un numero. Vale per quelli comprati e per quello in mano.
import { SHORT_NAMES, nameOf } from '../../catalog'
import type { CatalogId, Named } from '../../shared/basics'

/** Arredi con lo stesso nome hanno una numerazione sola: una cassa compatta e una a nastro si chiamano tutte e due «Cassa». */
const nameFor = (model: CatalogId): string => (SHORT_NAMES[model] ?? nameOf(model)).it

/** Il numero più piccolo libero fra gli arredi con lo stesso nome: quello che prenderebbe adesso uno nuovo. */
export function nextNumber(furniture: Iterable<Pick<Named, 'model' | 'number'>>, model: CatalogId): number {
  const name = nameFor(model), taken = new Set<number>()
  for (const other of furniture) if (nameFor(other.model) === name) taken.add(other.number)
  let number = 1
  while (taken.has(number)) number++
  return number
}

/** Solo il nome: nei motivi di un rifiuto un arredo si dice così (docs/tecnica/formati.md, 3). */
export const named = ({ id, model, number }: Named): Named => ({ id, model, number })
