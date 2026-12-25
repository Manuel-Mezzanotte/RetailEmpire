// Il guardaroba, wardrobe.json (docs/tecnica/formati.md, 10). Le voci le scrivono i Modelli: modelli.md, 8.2 e 8.3.
// Le funzioni `dress` e `tall` le scrive l'apertura del giro 2: qui ci sono i loro tipi.
import type { CatalogId, PerMille } from './basics'
import type { PersonLook } from './frame'

export interface Wardrobe {
  readonly edition: number
  readonly items: readonly {
    readonly id: string; readonly part: string; readonly shape: string; readonly colors: readonly string[]
    readonly since: number; readonly for?: readonly string[]
  }[]
  readonly never: readonly { readonly shapes: readonly [string, string]; readonly since: number }[]
  readonly share: Readonly<Record<'hat' | 'glasses', PerMille>>            // quanti li hanno
  readonly outfits: Readonly<Record<string, readonly string[]>>            // i vestiti completi della fase 1: 'owner-0', 'customer-3'
  readonly uniforms?: Readonly<Record<CatalogId, readonly string[]>>       // dalla fase 3: i pezzi di ogni ruolo
}
export type Dress = (person: PersonLook, member?: number) => readonly Wardrobe['items'][number][]   // member: il posto nel gruppo
export type Tall = (person: PersonLook, member?: number) => PerMille       // l'altezza: da 920 a 1.080
