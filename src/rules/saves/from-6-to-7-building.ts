// Dal formato 6 al 7: l'edificio cresce (CO-23). Di ogni casella comprata si tiene quanto si è pagata, perché togliendola ne torna l'80%
// (CO-35). Chi giocava prima non ne aveva comprata nessuna: il suo edificio è quello di partenza, e rende 0 €.
import type { Plain } from './plain'

export const withBoughtCells = (old: Plain): Plain => ({ ...old, plan: { ...(old.plan as Plain), bought: [] } })
