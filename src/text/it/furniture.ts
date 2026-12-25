// A che cosa serve un arredo (SC-222): una frase per ogni arredo che si può comprare, al massimo 100 caratteri. La chiave è l'id del catalogo.
import type { CatalogId } from '../../shared/basics'

export const furniture = {} satisfies Readonly<Record<CatalogId, string>>
