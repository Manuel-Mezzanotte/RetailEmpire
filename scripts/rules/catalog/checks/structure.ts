// I controlli sui ruoli e sulla struttura: muri, piani, scale, tetti, insegne e terreni.
import { at, difference, tally, type Check } from '../check'
import { codes, type Row } from '../csv'
import type { Problem } from '../problems'
import { need, type View } from '../view'

type Structure = Row<'struttura'>
const structures = (names: string): string[] => names.split(' ').map((name) => `structure-${name}`)
/** Un prezzo dei capitoli: `45.000` sono 45000 euro. */
const euro = (text: string): number => Number(text.replaceAll('.', ''))

/** Le righe del cap. 2 che non hanno il nome del file. */
const OTHER_NAMES: Readonly<Record<string, readonly string[]>> = {
  'Casella di edificio al piano terra': ['structure-floor'],
  'Casella di edificio ai piani superiori': structures('second-floor third-floor fourth-floor fifth-floor'),
  'Muro esterno pieno': ['structure-wall'], 'Rivestimento': ['structure-finishes'], 'Pannello di facciata': ['structure-facade'], 'Atrio': ['structure-atrium'],
  'Ascensore fra due livelli': ['structure-elevator'],
}
const EDGES: Readonly<Record<string, string>> = { 'un bordo': '1', 'due bordi': '2', 'tre bordi': '3' }

const LOT_PRICES: Readonly<Record<string, number>> = { 'lot-small': 3000, 'lot-medium': 10000, 'lot-large': 30000, 'lot-extra-large': 80000 }
const UPPER_FLOORS = structures('second-floor third-floor fourth-floor fifth-floor')

/** Ciò che si compra senza punti, dalla partenza (CA-33). */
const FREE = structures('wall wall-with-window wall-with-large-window window door floor flat-roof store-sign store-sign-medium store-sign-large')
const IN_PHASE_1 = structures('wall wall-with-window wall-with-large-window window door floor flat-roof store-sign partition interior-door')
/** Le tre insegne, dalla più piccola: prezzo e fase. */
const SIGNS: readonly (readonly [id: string, price: string, phase: string])[] = [
  ['structure-store-sign', '0', '1'], ['structure-store-sign-medium', '250', '2'], ['structure-store-sign-large', '900', '2'],
]

/** Come si paga una riga di CO-38: `una casella`, `due bordi`, `una casella o un lato di muro`, o niente se si paga a pezzo. */
function unitOf(name: string, how: string): string {
  if (how.includes('lato di muro')) return 'casella,bordo'
  if (how.startsWith('una casella') || name.startsWith('Casella')) return 'casella'
  return Object.hasOwn(EDGES, how) ? 'bordo' : 'pezzo'
}
const sizeOf = (row: { readonly largo: string; readonly profondo: string }): string => `${row.largo} × ${row.profondo}`

/** Un elenco di voci che devono essere proprio quelle: chi manca e chi è di troppo. */
function* exactly(view: View, column: 'nodo' | 'fase', wanted: readonly string[], found: (row: Structure) => boolean, what: string): Generator<Problem> {
  for (const row of view.structure.values()) if (found(row) !== wanted.includes(row.id)) yield at('struttura', row, column, `«${row[column]}»: ${row.id} ${found(row) ? 'non dovrebbe' : 'dovrebbe'} essere ${what}`)
  for (const id of wanted) if (!view.structure.has(id)) yield { file: 'struttura.csv', column: 'id', text: `manca ${id}` }
}

export const roles: readonly Check[] = [{
  group: 'Ruoli',
  says: '11 ruoli: 6 lavorano e arrivano nella fase 3, 5 decidono e arrivano nella 5. Ruolo e postazione si indicano a vicenda, la postazione c’è già nella fase del ruolo e la divisa è diversa per ognuno.',
  * find(view) {
    const all = [...view.roles.values()], kinds = tally(all.map((role) => `${role.tipo}, fase ${role.fase}`))
    if (all.length !== 11 || kinds.get('lavora, fase 3') !== 6 || kinds.get('decide, fase 5') !== 5) {
      yield { file: 'ruoli.csv', text: `${all.length} ruoli: ${[...kinds].map(([kind, count]) => `${count} × «${kind}»`).join(', ')}. Dovrebbero essere 6 × «lavora, fase 3» e 5 × «decide, fase 5»` }
    }
    const uniforms = new Map<string, string>()
    for (const role of all) {
      const same = uniforms.get(role.divisa)
      if (same !== undefined) yield at('ruoli', role, 'divisa', `è uguale a quella di ${same}`)
      uniforms.set(role.divisa, role.id)

      const stations = codes(role.postazione), back = [...view.furniture.values()].filter((piece) => piece.postazione_di === role.id).map(({ codice }) => codice)
      const { onlyA, onlyB } = difference(stations, back)
      if (onlyA.length) yield at('ruoli', role, 'postazione', `${onlyA.join(', ')}: in arredi.csv non sono postazioni di ${role.id}`)
      if (onlyB.length) yield at('ruoli', role, 'postazione', `mancano ${onlyB.join(', ')}, che in arredi.csv sono postazioni di ${role.id}`)
      for (const code of stations) if (Number(view.piece(code).fase) > Number(role.fase)) yield at('ruoli', role, 'fase', `${role.fase}: la postazione ${code} arriva nella ${view.piece(code).fase}`)
    }
  },
}]

export const structure: readonly Check[] = [{
  group: 'Struttura',
  says: 'Nomi, prezzi e misure sono quelli delle tre tabelle del cap. 2: quanto costa la struttura, i terreni intorno, quanto spazio prendono i collegamenti fra i piani. Lì manca solo il tetto piano, compreso nella casella di edificio.',
  * compare(view) {
    const costs = view.chapterTable(2, 'Quanto costa la struttura'), lots = view.chapterTable(2, 'I terreni intorno'), sizes = view.chapterTable(2, 'Quanto spazio prendono')
    if (!costs.length || !lots.length || !sizes.length) {
      yield { file: '2-costruire.md', text: 'non trovo più le tre tabelle: «Quanto costa la struttura», «I terreni intorno», «Quanto spazio prendono»' }
      return
    }
    const byName = new Map([...view.structure.values()].map((row) => [row.nome_it, row])), seen: string[] = []

    for (const [what, price, named] of costs) {
      const [name, how = ''] = what.replace(' (cap. 9)', '').split(/, (.*)/s), own = byName.get(name), ids = OTHER_NAMES[name] ?? (own ? [own.id] : [])
      seen.push(...ids)
      if (!ids.length) yield { file: 'struttura.csv', column: 'nome_it', text: `manca «${what}», che nel cap. 2 c’è` }
      const wanted = [...price.matchAll(/([\d.]+) €/g)].map(([, amount]) => euro(amount)), unit = unitOf(name, how), width = EDGES[how]
      for (const id of ids) {
        const row = need(view.structure.get(id), id), more = view.data(row).get('prezzo-piano'), mine = [row.prezzo, ...(more === undefined ? [] : [more])].map(Number)
        if (mine.join() !== wanted.join()) yield at('struttura', row, 'prezzo', `${mine.join(' €, più ')} €: nel cap. 2 è ${wanted.join(' €, più ')} €`)
        if (row.misura !== unit) yield at('struttura', row, 'misura', `«${row.misura}»: nel cap. 2 è «${what}»`)
        if (width !== undefined && row.largo !== width) yield at('struttura', row, 'largo', `${row.largo}: nel cap. 2 è «${what}»`)
      }
      const cited = [...named.matchAll(/`((?:structure|lot)-[a-z-]+)`/g)].map(([, id]) => id), wrong = cited.filter((id) => !ids.includes(id))
      if (ids.length && wrong.length) yield { file: '2-costruire.md', text: `«${what}» dice ${wrong.join(', ')}, in struttura.csv è ${ids.join(', ')}` }
    }
    for (const [name, size, , , price] of lots) {
      const row = byName.get(`Terreno ${name.toLowerCase()}`)
      if (!row) {
        yield { file: 'struttura.csv', column: 'nome_it', text: `manca il terreno «${name}», che nel cap. 2 c’è` }
        continue
      }
      seen.push(row.id)
      if (row.misura !== 'pezzo') yield at('struttura', row, 'misura', `«${row.misura}»: un terreno si paga a pezzo`)
      if (sizeOf(row) !== size) yield at('struttura', row, 'largo', `${sizeOf(row)}: nel cap. 2 è ${size}`)
      if (Number(row.prezzo) !== euro(price.split(' €')[0])) yield at('struttura', row, 'prezzo', `${row.prezzo} €: nel cap. 2 è ${price}`)
    }
    for (const [names, size] of sizes) for (const name of names.split(', ')) {
      const wanted = size.split(',')[0], own = byName.get(name), piece = own ? undefined : [...view.furniture.values()].find((row) => row.nome_it.toLowerCase().split(' ')[0] === name.toLowerCase()), row = own ?? piece
      if (!row) yield { file: 'struttura.csv', column: 'nome_it', text: `manca «${name}», che nel cap. 2 c’è` }
      else if (sizeOf(row) !== wanted) yield at(own ? 'struttura' : 'arredi', row, 'largo', `${sizeOf(row)}: nel cap. 2 «${name}» è ${wanted}`)
    }

    const counted = tally(seen), { onlyB } = difference(seen, view.structure.keys())
    for (const [id, times] of counted) if (times > 1) yield { file: '2-costruire.md', text: `${id} c’è in ${times} righe` }
    for (const id of onlyB) if (id !== 'structure-flat-roof') yield at('struttura', need(view.structure.get(id), id), 'id', `${id} non è in nessuna delle tre tabelle del cap. 2`)
  },
}, {
  group: 'Struttura',
  says: 'I prezzi dei terreni sono quelli della guida (60). Scale mobili e ascensore stanno nelle loro fasce (59), anche con tutti i piani.',
  * find(view) {
    const row = (id: string): Structure => need(view.structure.get(id), id), price = (id: string): number => Number(row(id).prezzo)
    for (const [id, wanted] of Object.entries(LOT_PRICES)) if (price(id) !== wanted) yield at('struttura', row(id), 'prezzo', `${price(id)} €: nella guida è ${wanted}`)
    for (const id of structures('escalator double-escalator')) if (price(id) < 25000 || price(id) > 60000) yield at('struttura', row(id), 'prezzo', `${price(id)} €: le scale mobili vanno da 25.000 a 60.000 €`)
    const elevator = row('structure-elevator'), more = need(view.data(elevator).get('prezzo-piano'), '«prezzo-piano=» dell’ascensore')
    const [from, to] = [price(elevator.id), price(elevator.id) + (UPPER_FLOORS.filter((id) => view.structure.has(id)).length - 1) * Number(more)]
    if (from < 40000 || to < from || to > 100000) yield at('struttura', elevator, 'prezzo', `da ${from} a ${to} € con tutti i piani: gli ascensori vanno da 40.000 a 100.000 €`)
  },
}, {
  group: 'Struttura',
  says: 'Muri, finestre, vetrate, ingressi, pavimento, tetto piano e insegne si comprano dalla partenza, senza punti: tutto il resto lo apre un nodo. Finestre, vetrate e ciò che sta già nell’edificio di partenza sono della fase 1. Le tre insegne costano 0, 250 e 900 €.',
  * find(view) {
    yield * exactly(view, 'nodo', FREE, (row) => row.nodo === 'partenza', 'fra le cose che si comprano dalla partenza')
    yield * exactly(view, 'fase', IN_PHASE_1, (row) => row.fase === '1', 'della fase 1')
    for (const [id, price, phase] of SIGNS) {
      const sign = view.structure.get(id)
      if (sign && sign.prezzo !== price) yield at('struttura', sign, 'prezzo', `${sign.prezzo} €: questa insegna costa ${price} €`)
      if (sign && sign.fase !== phase) yield at('struttura', sign, 'fase', `${sign.fase}: questa insegna è della fase ${phase}`)
    }
  },
}]
