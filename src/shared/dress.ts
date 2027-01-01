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
export type Tall = (person: PersonLook, member?: number) => PerMille       // l'altezza: da 920 a 1.080; un bambino 670
/** La testa: quante volte è più grande, su mille, e di quanti millimetri sta più avanti in chi ha la schiena curva. */
export type Head = (person: PersonLook, member?: number) => { readonly size: PerMille; readonly ahead: number }

// per TypeScript una coppia, letta da un file, è un elenco qualsiasi: che sia scritto giusto lo guardano le prove
const { items, outfits } = file as unknown as Wardrobe
const wardrobe = new Map(items.map((item) => [item.id, item]))
/** Quanti sono i vestiti completi dei clienti. */
let customers = 0
while (Object.hasOwn(outfits, `customer-${customers}`)) customers += 1

/**
 * I campioni della fase 2, uno o più per profilo (AS-84): `senior-0` è il vestito numero 0 di un anziano. Servono a far vedere come sono: chi è
 * vestito davvero così lo deciderà il tiro a sorte. In una famiglia dal terzo in poi sono bambini (AS-86).
 */
const sampleOf = ({ kind, look, profile }: PersonLook, member: number): string | null => {
  const name = `${profile}-${look + member}`
  return kind === 'customer' && profile && Object.hasOwn(outfits, name) ? name : null
}
/** Un bambino è alto due terzi di un adulto. Quanto ha grande la testa lo sceglie Manuel: i tre bambini sono uguali, e l'hanno 1, 1,1 e 1,2 volte. */
const CHILD = 670, HEADS: Readonly<Record<string, PerMille>> = { 'family-2': 1_000, 'family-3': 1_100, 'family-4': 1_200 }
/** La testa di un anziano sta più avanti di tanti millimetri: con il dorso tondo del cardigan lo fa sembrare un po' curvo. */
const STOOPS = 40

/**
 * Che cosa ha addosso, sempre lo stesso per gli stessi numeri. Nella fase 1 non si tira niente: `look` dice quale dei vestiti completi. I
 * clienti li prendono a turno, e i compagni di un gruppo quelli dopo.
 */
export const dress: Dress = (person, member = 0) => {
  const { kind, look } = person, name = kind === 'owner' ? `owner-${look}` : sampleOf(person, member) ?? `customer-${(look + member) % customers}`
  if (!Object.hasOwn(outfits, name)) throw new Error(`guardaroba: non c'è nessun vestito «${name}»`)
  return outfits[name].flatMap((id) => wardrobe.get(id) ?? [])
}
/** Quanto è alta. Nella fase 1 sono tutti uguali. */
export const tall: Tall = (person, member = 0) => (Object.hasOwn(HEADS, sampleOf(person, member) ?? '') ? CHILD : 1_000)
/** Com'è la sua testa. Nella fase 1 sono tutte uguali. */
export const head: Head = (person, member = 0) => {
  const name = sampleOf(person, member)
  return { size: (name ? HEADS[name] : undefined) ?? 1_000, ahead: name?.startsWith('senior-') ? STOOPS : 0 }
}
