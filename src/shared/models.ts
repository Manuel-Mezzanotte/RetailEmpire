// L'elenco dei modelli pronti e le parti che si colorano (docs/tecnica/formati.md, 10). Lo scrive `npm run models`: modelli.md, 2.
import type { CatalogId } from './basics'

export interface ModelIndex {
  readonly blender: string
  readonly packs: { readonly hash: string; readonly bytes: number }         // packs.json, i fogli stampati sulle confezioni: sta accanto ai .glb
  readonly files: Readonly<Record<string, ModelFile>>                      // 'furniture/017', 'shapes/shape-bottle', 'shapes/crate-small'
  readonly products: Readonly<Record<CatalogId, string>>                   // solo i prodotti con un file su misura
}
/** Come stanno i freschi (AS-146): a mucchio la frutta e la verdura sfuse, a tegole il pesce, a strati i cestini. */
export type FreshLay = 'heap' | 'tiles' | 'layers'
export interface ModelFile {
  readonly hash: string; readonly bytes: number; readonly triangles: readonly [near: number, far: number]
  readonly zones: readonly string[]; readonly points: readonly string[]
  readonly stacks?: true                                                   // solo le forme: un pezzo può stare sopra un altro
  readonly lay?: FreshLay                                                  // solo i freschi e la carne: come stanno sul ripiano
}
/** paint-names.json: la chiave è il nome italiano del catalogo. */
export type PaintNames = Readonly<Record<string, { readonly name: string; readonly start: string }>>
/** Una parte colorata. Stanno dentro il .glb, sulla radice del modello, in `zones`, nell'ordine dei loro numeri. */
export interface Zone {
  readonly name: string
  readonly start: string                                                   // 'main', 'second' (nella merce sono i colori del prodotto, altrove quelli del negozio) o uno fisso: '#e4b473'
  readonly paint?: true                                                    // si può dipingere
  readonly rough: number; readonly metal: number; readonly glow: number    // quanto è opaca, metallica, luminosa: da 0 a 1
}
