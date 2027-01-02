// Da una persona ai suoi vestiti (docs/tecnica/modelli.md, 8.3). Il guardaroba è wardrobe.json (docs/tecnica/formati.md, 10): le voci le
// scrivono i Modelli.
import type { CatalogId, PerMille } from './basics'
import { pick, STREAM } from './dice'
import type { PersonLook } from './frame'
import file from './wardrobe.json'

export interface Wardrobe {
  readonly edition: number
  readonly items: readonly {
    readonly id: string; readonly part: string; readonly shape: string; readonly colors: readonly string[]
    readonly since: number
    readonly for?: readonly string[]                                       // solo per loro, e loro in quella parte scelgono solo fra queste
    readonly not?: readonly string[]                                       // a chi non va mai: un profilo, `child`, `woman`, `man`
  }[]
  readonly never: readonly { readonly shapes: readonly [string, string]; readonly since: number }[]
  readonly share: Readonly<Record<'hat' | 'glasses', PerMille>>            // quanti li hanno
  readonly outfits: Readonly<Record<string, readonly string[]>>            // i vestiti completi: 'owner-0', e 'customer-3' di chi è nato con la prima edizione
  readonly uniforms?: Readonly<Record<CatalogId, readonly string[]>>       // dalla fase 3: i pezzi di ogni ruolo
}
type Item = Wardrobe['items'][number]
export type Dress = (person: PersonLook, member?: number) => readonly Item[]   // member: il posto nel gruppo
export type Tall = (person: PersonLook, member?: number) => PerMille       // l'altezza: da 920 a 1.080; un bambino 670
/** La testa: quante volte è più grande, su mille, e di quanti millimetri sta più avanti in chi ha la schiena curva. */
export type Head = (person: PersonLook, member?: number) => { readonly size: PerMille; readonly ahead: number }

// per TypeScript una coppia, letta da un file, è un elenco qualsiasi: che sia scritto giusto lo guardano le prove
const { items, never, outfits, share } = file as unknown as Wardrobe
const wardrobe = new Map(items.map((item) => [item.id, item]))
/** Quanti sono i vestiti completi dei clienti. */
let customers = 0
while (Object.hasOwn(outfits, `customer-${customers}`)) customers += 1

/** Il numero di ogni parte nel tiro a sorte: non cambia mai, come un flusso. Il 7 è della giacca d'inverno (fase 4). */
const PART = { gear: 0, hat: 1, hair: 2, glasses: 3, top: 4, pants: 5, shoes: 6, skin: 8, face: 9, build: 10 } as const
/** E quello di ciò che non è una parte: se ha il cappello, se ha gli occhiali, quanto è alta, se è una donna, a quale genitore somiglia. */
const LUCK = { hat: 20, glasses: 21, tall: 22, woman: 23, parent: 24 } as const
type Part = keyof typeof PART
/** Nell'ordine di quei numeri: chi viene dopo si adatta a chi c'è già. */
const PARTS = Object.keys(PART).sort((a, b) => PART[a as Part] - PART[b as Part]) as readonly Part[]
/** Le voci di ogni parte, e l'edizione in cui quella parte è nata: chi c'era già la riceve com'era allora (AS-75). */
const closet = new Map(PARTS.map((part) => { const all = items.filter((item) => item.part === part); return [part, { all, born: Math.min(...all.map(({ since }) => since)) }] }))

/** Un bambino (AS-86): alto due terzi di un adulto, con la testa un quinto più grande (decisione 105). In una famiglia lo sono dal terzo in poi. */
const CHILD = { tall: 670, head: 1_200 }
export const isChild = ({ kind, profile }: PersonLook, member: number): boolean => kind === 'customer' && profile === 'family' && member >= 2
/** La testa di un anziano sta più avanti di tanti millimetri: con il dorso tondo del cardigan lo fa sembrare un po' curvo. */
const STOOPS = 40
/** La più bassa e la più alta, su mille: la media è il modello. */
const SHORTEST = 920, TALLEST = 1_080
/** Su dieci coppie di genitori o di anziani, quante sono una donna e un uomo. */
const COUPLES = 9

/** Chi è nato con la prima edizione ha uno dei venti vestiti completi; il proprietario ne ha sempre uno dei due. */
const isReady = ({ kind, wardrobe: edition }: PersonLook): boolean => kind === 'owner' || edition < 2
const draw = (n: number, { look }: PersonLook, what: number, member: number): number => pick(n, look, STREAM.clothes, what, member)
/** Se è una donna: di chi guida la spesa lo dicono le regole, d'accordo con il suo nome (CL-02); gli altri a sorte. */
function isWoman(person: PersonLook, member: number): boolean {
  if (member === 0) return person.woman ?? draw(2, person, LUCK.woman, 0) === 0
  if (member === 1 && (person.profile === 'family' || person.profile === 'senior')) return isWoman(person, 0) !== (draw(10, person, LUCK.woman, 1) < COUPLES)
  return draw(2, person, LUCK.woman, member) === 0
}

/** Che cosa ha addosso, sempre lo stesso per gli stessi numeri (AS-82): una parte alla volta, ogni volta fra ciò che va d'accordo con il resto. */
function drawn(person: PersonLook, member: number): readonly Item[] {
  const { profile, wardrobe: edition } = person, child = isChild(person, member), who = child ? 'child' : profile, sex = isWoman(person, member) ? 'woman' : 'man'
  let worn: readonly Item[] = []
  for (const part of PARTS) {
    const { all, born } = closet.get(part) ?? { all: [], born: 1 }, upTo = Math.max(edition, born)
    const fits = all.filter((item) => item.since <= upTo && !item.not?.some((word) => word === who || word === sex)), his = who ? fits.filter((item) => item.for?.includes(who)) : []
    // un figlio ha la pelle di uno dei genitori
    if (part === 'skin' && child) { worn = [...worn, ...drawn(person, draw(2, person, LUCK.parent, member)).filter((item) => item.part === 'skin')]; continue }
    // chi ha voci del suo profilo le ha sempre; gli altri hanno cappello e occhiali solo qualche volta, e nessun oggetto
    if (!his.length && (part === 'gear' || (part === 'hat' || part === 'glasses') && draw(1_000, person, LUCK[part], member) >= share[part])) continue
    const choice = (his.length ? his : fits.filter((item) => !item.for)).filter((item) => !worn.some((other) => clash(item.shape, other.shape, upTo)))
    if (choice.length) worn = [...worn, choice[draw(choice.length, person, PART[part], member)]]
    else if (part !== 'hat' && part !== 'glasses') throw new Error(`guardaroba: a ${who ?? 'un cliente'} non resta niente per «${part}»`)
  }
  return worn
}
const clash = (one: string, other: string, edition: number): boolean => never.some(({ shapes: [a, b], since }) => since <= edition && ((a === one && b === other) || (a === other && b === one)))

export const dress: Dress = (person, member = 0) => {
  if (!isReady(person)) return drawn(person, member)
  const { kind, look } = person, name = kind === 'owner' ? `owner-${look}` : `customer-${(look + member) % customers}`
  if (!Object.hasOwn(outfits, name)) throw new Error(`guardaroba: non c'è nessun vestito «${name}»`)
  return outfits[name].flatMap((id) => wardrobe.get(id) ?? [])
}
/** Quanto è alta. Chi è nato con la prima edizione è alto come tutti gli altri di allora. */
export const tall: Tall = (person, member = 0) => (isChild(person, member) ? CHILD.tall : isReady(person) ? 1_000 : SHORTEST + draw(TALLEST - SHORTEST + 1, person, LUCK.tall, member))
/** Com'è la sua testa. */
export const head: Head = (person, member = 0) =>
  ({ size: isChild(person, member) ? CHILD.head : 1_000, ahead: person.profile === 'senior' && !isReady(person) ? STOOPS : 0 })
