// I campi delle pagine che le regole finte riempiono già e quelle vere non ancora. Finché sono qui, le prove che confrontano una pagina
// vera con il suo esempio non li guardano. Chi ne riempie uno lo toglie da qui: `filled` ferma la prova se resta. Vuoto, questo file si cancella.

/** Di ogni pagina, la strada del campo. `[]`: di ogni elemento di quell'elenco. */
export const NOT_FILLED: Readonly<Record<string, readonly string[]>> = {
  bar: ['toReorder'], stockroom: ['freeModules', 'goods[].stock'], product: ['stock'], order: ['items[].stock'],
  // le regole vere li riempiono già, ma non per un passante della fase 1: in pages.test.ts i clienti sono di quelli. La visita la confronta visit-fields.test.ts
  customer: ['visit', 'person.profile', 'person.travel', 'person.woman'], checkout: ['people[].profile', 'people[].woman'],
}
/** Di una visita: si contano dal giro 2, e i pensieri nascono quando qualcuno li pensa. */
export const NOT_IN_VISIT: readonly string[] = ['satisfaction', 'patience', 'thoughts']

type Fields = Readonly<Record<string, unknown>>
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null

/** La stessa cosa senza quel campo. */
function without(value: unknown, [step, ...rest]: readonly string[]): unknown {
  const name = step.replace('[]', '')
  if (!isFields(value) || !(name in value)) return value
  const { [name]: field, ...others } = value
  if (rest.length === 0) return others
  return { ...value, [name]: Array.isArray(field) ? field.map((one) => without(one, rest)) : without(field, rest) }
}
/** Se quel campo c'è, almeno una volta. */
function has(value: unknown, [step, ...rest]: readonly string[]): boolean {
  const name = step.replace('[]', '')
  if (!isFields(value) || !(name in value)) return false
  const field = value[name]
  return rest.length === 0 || (Array.isArray(field) ? field : [field]).some((one) => has(one, rest))
}

const strip = (aspect: string, page: unknown): unknown => (NOT_FILLED[aspect] ?? []).reduce((left, path) => without(left, path.split('.')), page)
/** Gli esempi finti com'erano, senza i campi che le regole vere non riempiono ancora. */
export function known<All extends Readonly<Record<string, { readonly full: unknown; readonly empty: unknown }>>>(all: All): All {
  return Object.fromEntries(Object.entries(all).map(([aspect, page]) => [aspect, { ...page, full: strip(aspect, page.full), empty: strip(aspect, page.empty) }])) as unknown as All
}
/** I campi dell'elenco che questa pagina vera ha già: devono essere nessuno. */
export const filled = (aspect: string, page: unknown): readonly string[] => (NOT_FILLED[aspect] ?? []).filter((path) => has(page, path.split('.')))
