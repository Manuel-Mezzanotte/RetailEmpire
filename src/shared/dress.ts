// Da una persona ai suoi vestiti (docs/tecnica/modelli.md, 8.3). Il guardaroba è wardrobe.json (docs/tecnica/formati.md, 10): le voci le
// scrivono i Modelli.
import type { CatalogId, PerMille } from './basics'
import type { PersonLook } from './frame'
import file from './wardrobe.json'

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

// per TypeScript una coppia, letta da un file, è un elenco qualsiasi: che sia scritto giusto lo guardano le prove
const { items, outfits } = file as unknown as Wardrobe
const wardrobe = new Map(items.map((item) => [item.id, item]))
/** Quanti sono i vestiti completi dei clienti. */
let customers = 0
while (Object.hasOwn(outfits, `customer-${customers}`)) customers += 1

/**
 * Che cosa ha addosso, sempre lo stesso per gli stessi numeri. Nella fase 1 non si tira niente: `look` dice quale dei vestiti completi. I
 * clienti li prendono a turno, e i compagni di un gruppo quelli dopo.
 */
export const dress: Dress = ({ kind, look }, member = 0) => {
  const name = kind === 'owner' ? `owner-${look}` : `customer-${(look + member) % customers}`
  if (!Object.hasOwn(outfits, name)) throw new Error(`guardaroba: non c'è nessun vestito «${name}»`)
  return outfits[name].flatMap((id) => wardrobe.get(id) ?? [])
}
/** Quanto è alta. Nella fase 1 sono tutti uguali. */
export const tall: Tall = () => 1_000
