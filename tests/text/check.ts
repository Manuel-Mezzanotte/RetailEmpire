// Il controllo di un testo nelle due lingue. Lo usa texts.test.ts, per i testi veri e per provare che si accorga degli sbagli.
import { DEPARTMENTS, FURNITURE, PRODUCTS, SHAPES, STRUCTURE } from '@/catalog'
import type { CatalogId, Named } from '@/shared/basics'
import type { Entry, FurnitureModel } from '@/shared/catalog'
import { furnitureName, type Language } from '@/text'
import type { Topic } from '@/text/sentences'
import { WORDS } from './words'

/** Le lunghezze di SC-181, riscritte a mano. `words` è tutto ciò che la regola non misura. */
const LONGEST = { first: 60, second: 70, refusals: 80, buttons: 26, info: 160, purposes: 100, words: Infinity } as const
/** In quante frasi al massimo, dove la regola lo dice. */
const SENTENCES: Partial<Record<Group, number>> = { info: 2, purposes: 1 }
export type Group = keyof typeof LONGEST
const MESSAGES: readonly Group[] = ['first', 'second', 'refusals']

type Text = string | ((data: never) => string)
const LANGUAGES = ['it', 'en'] as const
/** Le parole che nelle due lingue si scrivono davvero uguali. Chi ne aggiunge una la scrive qui. */
const SAME: readonly string[] = ['Email', 'Password', 'Avatar', 'Menu', 'Slot 2', 'Account', 'Mouse']

const say = (text: Text, data: object): string => (typeof text === 'string' ? text : text(data as never))

const isNamed = (value: unknown): value is Named => typeof value === 'object' && value !== null && 'model' in value
/** L'elenco del catalogo a cui appartiene un id. Se non è un id, niente. */
const listOf = (value: unknown): readonly Entry[] | undefined =>
  [FURNITURE, PRODUCTS, STRUCTURE, SHAPES, DEPARTMENTS].find((list: readonly Entry[]) => list.some(({ id }) => id === value))

/** Lo stesso dato, con un altro valore: un altro prodotto, un'ora e un minuto più tardi, molte cose in più. */
function changed(value: unknown): unknown {
  if (isNamed(value)) return { ...value, number: value.number + 1 }
  if (typeof value === 'number') return value + 61_000
  return listOf(value)?.find(({ id }) => id !== value)?.id ?? `${String(value)}?`
}
/** I dati che la frase usa davvero: cambiandone uno cambia anche lei. Leggerne uno senza scriverlo non basta. */
const usedBy = (text: Text, data: object): readonly string[] => Object.entries(data).filter(([key, value]: [string, unknown]) => {
  try {
    return say(text, { ...data, [key]: changed(value) }) !== say(text, data)
  } catch {
    return true                                          // con un valore che non esiste la frase si è fermata: quel dato le serve
  }
}).map(([key]) => key)

/** I numeri più lunghi che possono capitare in una frase. */
const BIG: Readonly<Record<string, number>> = {
  others: 1_499, crates: 2_500, stockroom: 1_494, dock: 6, units: 9_999, customers: 9_999, waiting: 9_999, day: 3,
  missing: 123_456_789, now: 123_456_789, profit: -123_456_789, max: 1_099_099,
}
/** Dove l'avviso può parlare solo di certi arredi: una cassa, uno scaffale del retro, un espositore, una cassa con le sue buste. */
const ONLY: Readonly<Record<string, (model: FurnitureModel) => boolean>> = {
  serve: (model) => model.stationOf === 'role-cashier',
  store: (model) => model.category === 'stockroom' && model.keeps !== null,
  product: (model) => model.category !== 'stockroom' && model.keeps !== null,
  bags: (model) => model.category === 'checkouts' && model.shelves > 0,
}
const longestOf = (entries: readonly Entry[], language: Language): CatalogId =>
  entries.reduce((best, entry) => (entry.name[language].length > best.name[language].length ? entry : best)).id

/** Gli stessi dati con i nomi e i numeri più lunghi: SC-181 vale «con il nome più lungo che può capitare». */
function stretched(data: object, language: Language): object {
  // le buste sono sempre di una cassa (ME-112)
  const then = 'furniture' in data && 'units' in data ? 'bags' : 'then' in data ? String(data.then) : ''
  const models = FURNITURE.filter(ONLY[then] ?? (() => true))
  // di uno scaffale del retro con il nome lungo ce ne possono essere due cifre; di tutto il resto fino a 1.500 (CO-109)
  const number = then === 'store' ? 99 : 1_500
  return Object.fromEntries(Object.entries(data).map(([key, value]: [string, unknown]) => {
    if (isNamed(value)) return [key, { ...value, model: longestOf(models, language), number }]
    if (key === 'who') return [key, 'Massimiliano']
    const list = listOf(value)
    return [key, list ? longestOf(list, language) : typeof value === 'number' ? BIG[key] ?? value : value]
  }))
}

/** Ciò che non va in una scritta da sola, qualunque lingua sia. */
function wrongSigns(text: string, language: Language): string[] {
  const found: string[] = []
  if (/[!¡]/.test(text)) found.push('ha un punto esclamativo (SC-180)')
  if (/['"]/.test(text)) found.push('ha un apostrofo o delle virgolette dritte: si scrivono ’ e “ ”, come nel catalogo')
  if (/\.\.\.| {2}|^\s|\s$/.test(text)) found.push('ha tre puntini, due spazi di fila o uno spazio in fondo')
  for (const word of WORDS.flatMap(({ notIt, notEn }) => (language === 'it' ? notIt : notEn) ?? [])) {
    if (new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'iu').test(text)) found.push(`usa «${word}», che nel gioco ha un altro nome (SC-187): tests/text/words.ts`)
  }
  return found
}

/** In un messaggio il nome sta da solo, senza articolo: o la frase comincia da lui, o c'è prima un «due punti» (SC-182). */
function nameInside(text: string, data: object, language: Language): string[] {
  const names = Object.values(data).flatMap((value: unknown) => {
    const entry = listOf(value)?.find(({ id }) => id === value)
    return isNamed(value) ? [furnitureName(value, language)] : entry ? [entry.name[language]] : []
  })
  return names.filter((name) => text.includes(name) && !text.startsWith(name) && !text.includes(`: ${name}`))
    .map((name) => `ha «${name}» in mezzo alla frase: il nome sta da solo (SC-182)`)
}

/** Un testo nelle due lingue, provato con i suoi esempi: ciò che non va, una riga per cosa. */
export function problemsOf(where: string, group: Group, texts: Readonly<Record<Language, Text>>, examples: readonly object[] = []): string[] {
  const problems: string[] = []
  const withData = LANGUAGES.some((language) => typeof texts[language] === 'function')
  if (withData && examples.length === 0) return [`${where}: ha dei dati ma nessun esempio con cui provarla`]
  const heard = new Map<string, string>()
  for (const data of withData ? examples : [{}]) {
    const said = { it: say(texts.it, data), en: say(texts.en, data) }
    // due casi che in una lingua si distinguono si devono distinguere anche nell'altra
    for (const [it, en] of heard) if ((it === said.it) !== (en === said.en)) problems.push(`${where}: «${it}» e «${said.it}» in inglese sono «${en}» e «${said.en}»`)
    heard.set(said.it, said.en)
    const used = { it: usedBy(texts.it, data).join(', ') || 'nessun dato', en: usedBy(texts.en, data).join(', ') || 'nessun dato' }
    if (used.it !== used.en) problems.push(`${where}: l'italiano usa ${used.it}, l'inglese ${used.en}`)
    // «10:40» e «+1» non hanno parole: sono uguali per forza
    if (said.it === said.en && /\p{L}/u.test(said.it) && !SAME.includes(said.it)) problems.push(`${where}: «${said.it}» è uguale nelle due lingue`)
    for (const language of LANGUAGES) {
      const text = said[language], long = say(texts[language], stretched(data, language))
      const wrong = [...wrongSigns(text, language), ...(MESSAGES.includes(group) ? nameInside(text, data, language) : [])]
      problems.push(...wrong.map((what) => `${where}: «${text}» ${what}`))
      if (long.length > LONGEST[group]) problems.push(`${where}: «${long}» è di ${long.length} caratteri, al massimo ${LONGEST[group]}`)
      if ((text.match(/[.?](?=\s|$)/g)?.length ?? 0) > (SENTENCES[group] ?? Infinity)) problems.push(`${where}: «${text}» ha troppe frasi`)
    }
  }
  return [...new Set(problems)]
}

/** Tutti i testi di un argomento, uno dentro l'altro, ognuno con la strada per arrivarci. */
function leavesOf(topic: Topic, path: readonly string[] = []): readonly { readonly path: readonly string[]; readonly text: Text }[] {
  return Object.entries(topic).flatMap(([name, value]) =>
    (typeof value === 'object' ? leavesOf(value, [...path, name]) : [{ path: [...path, name], text: value }]))
}
const at = (from: unknown, path: readonly string[]): unknown =>
  path.reduce<unknown>((inside, name) => (typeof inside === 'object' && inside !== null ? Reflect.get(inside, name) : undefined), from)

/** Un argomento intero: ogni testo sta in un gruppo solo, e nel suo gruppo va bene. */
export function topicProblems(name: string, topic: Readonly<Record<Language, Topic>>, examples: object): string[] {
  return leavesOf(topic.it).flatMap(({ path, text }) => {
    const where = [name, ...path].join('.')
    const groups = path.filter((step): step is Group => ['buttons', 'refusals', 'info', 'words'].includes(step))
    if (groups.length !== 1) return [`${where}: deve stare in un gruppo solo fra buttons, refusals, info e words`]
    return problemsOf(where, groups[0], { it: text, en: at(topic.en, path) as Text }, (at(examples, path) ?? []) as readonly object[])
  })
}

/** Se un testo, o un gruppo di testi, ha almeno una frase con dei dati. */
type HasData<T> = T extends string ? never : T extends (data: never) => string ? true : { [K in keyof T]: HasData<T[K]> }[keyof T]
/** Gli esempi che servono a un argomento: almeno uno per ogni frase con dei dati, e niente per le altre. */
export type Examples<T> = {
  readonly [K in keyof T as [HasData<T[K]>] extends [never] ? never : K]:
    T[K] extends (data: infer D) => string ? readonly [D, ...D[]] : Examples<T[K]>
}
