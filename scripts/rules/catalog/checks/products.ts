// I controlli su quanto tiene un arredo, sui prodotti e sui materiali.
import { at, sum, tally, type Check } from '../check'
import { codes, type Row } from '../csv'
import { canStand, holds, shelfOf } from '../geometry'
import type { Problem } from '../problems'
import { hundredths, need, ringKey, type View } from '../view'

type Product = Row<'prodotti'>
const names = (line: string): string[] => line.split(' ')
const phaseOf = (row: { readonly fase: string }): number => Number(row.fase)
const priceOf = (product: Product): number => hundredths(product.prezzo)
const costOf = (product: Product): number => hundredths(product.costo)

/** Quanti pezzi stanno in un modulo da deposito, dalla guida (pag. 55). */
const IN_ONE_MODULE: Readonly<Record<string, number>> = {
  'tomatoes': 200, 'fresh-milk': 80, 'spaghetti': 100, 'plush-toys': 30, 'smartphones': 40, 'televisions': 5, 'washing-machines': 2,
}
/** I due nomi che nella guida da soli non si capiscono. */
const CLEARER: Readonly<Record<string, string>> = { 'crudo': 'prosciutto crudo', 'sacchi': 'sacchi per rifiuti' }
const ASKED_BY_MANUEL = ['Birra', 'Spumante', 'Vino bianco', 'Vino rosso']
/** I nodi con delle varianti nel secondo e nel terzo anello (decisione 13). */
const VARIANT_NODES = names('node-dairy node-produce node-jeans node-phones node-stationery node-toys node-furniture')

/** Pezzi per collo e costo di un collo, in centesimi, dalla guida. */
const CRATES_FROM_GUIDE: Readonly<Record<string, readonly [pieces: number, cost: number]>> = {
  'fresh-milk': [24, 1440], 'apples': [20, 900], 'penne': [24, 1200], 'baguette': [12, 720], 'mozzarella': [12, 2400], 'tomatoes': [16, 800],
  'apple-juice': [12, 1080], 'sorbet': [16, 1600], 'rice': [10, 2000],
}
/** Prezzi di un pezzo dalla guida, in centesimi. */
const PRICES_FROM_GUIDE: Readonly<Record<string, number>> = {
  'fresh-milk': 160, 'coffee': 590, 'cookies': 250, 'cereal': 300, 'spaghetti': 140, 'tomatoes': 230, 'chocolate': 180, 'chewing-gum': 100, 'rice': 300,
}
/** La guida scrive sia il costo sia il prezzo di questi tre, e il margine esce dai limiti. */
const ODD_MARGINS = names('spaghetti tomatoes fresh-milk')
/** Chi apre latticini e surgelati non apre anche il loro arredo (CA-36). */
const WITHOUT_FURNITURE = [ringKey('node-dairy', 1), ringKey('node-dairy', 2), ringKey('node-dairy', 3), ringKey('node-frozen-food', 1)]
const CARRIED_FROM_GUIDE: Readonly<Record<string, string>> = {
  'fresh-milk': 'mano', 'smartphones': 'mano', 'spaghetti': 'mano', 'cookies': 'mano', 'televisions': 'ingombrante', 'washing-machines': 'ingombrante',
}
const BULKY: Readonly<Record<string, number>> = { 'dept-electronics': 1, 'dept-appliances': 4, 'dept-furniture': 12, 'dept-sports': 1 }
const DEMAND: Readonly<Record<string, number>> = { alta: 3, media: 2, bassa: 1 }

/** Le buste di carta, le casse che le tengono e quante ce ne stanno (decisione 66). */
const BAGS = 'paper-bags', CHECKOUTS = '108-113', IN_ONE_CHECKOUT = 500

/** Il mezzo più piccolo che basta per un pezzo (CA-23). L'ingombro è in centesimi. */
const carriedBy = (size: number): string => (size <= 350 ? 'mano' : size <= 800 ? 'cestino' : size < 2000 ? 'carrello' : 'ingombrante')
/** Ogni coppia di cose diverse di un elenco. */
const pairs = <T>(things: readonly T[]): [T, T][] => things.flatMap((one, i) => things.slice(i + 1).map((other): [T, T] => [one, other]))
/** Se due elenchi hanno qualcosa in comune. */
const share = (a: string, b: string): boolean => codes(a).some((one) => codes(b).includes(one))

/** Ogni prodotto e ogni materiale, con il suo file. */
const everyGoods = (view: View): (readonly [file: 'prodotti' | 'materiali', row: Row<'materiali'>])[] => [
  ...[...view.products.values()].map((row) => ['prodotti', row] as const), ...[...view.supplies.values()].map((row) => ['materiali', row] as const),
]
/** I primi di un elenco lungo. */
const some = (ids: readonly string[]): string => ids.slice(0, 5).join(', ') + (ids.length > 5 ? ` e altri ${ids.length - 5}` : '')
const wrongProduct = (view: View, id: string, column: keyof Product & string, ok: boolean, text: string): Problem[] => (ok ? [] : [at('prodotti', view.product(id), column, text)])

export const capacity: readonly Check[] = [{
  group: 'Capienze',
  says: 'Capienza = parte intera di spazio ÷ ingombro. Tornano gli esempi della guida: 30 e 80 pacchi di pasta (23), il modulo da deposito (55), 10 colli in uno scaffale del retro (54), le 24 bottiglie nel frigo (24).',
  * find(view) {
    const pasta = view.product('spaghetti'), milk = view.product('fresh-milk')
    const holdsSome = (code: string, product: Product, wanted: number): Problem[] => {
      const piece = view.piece(code), found = view.capacity(piece, product)
      return found === wanted ? [] : [at('arredi', piece, 'spazio', `un ripiano del ${code} tiene ${found} × «${product.nome_it}» (ingombro ${product.ingombro}), nella guida sono ${wanted}`)]
    }
    const shelves = (code: string, wanted: string): Problem[] =>
      view.piece(code).ripiani === wanted ? [] : [at('arredi', view.piece(code), 'ripiani', `${view.piece(code).ripiani}: nella guida sono ${wanted}`)]
    yield * [...shelves('001', '1'), ...shelves('002', '1'), ...holdsSome('001', pasta, 30), ...holdsSome('002', pasta, 80)]
    for (const [id, count] of Object.entries(IN_ONE_MODULE)) yield * holdsSome(view.product(id).ambiente === 'freddo' ? '124' : '118', view.product(id), count)
    const rack = view.piece('118'), inRack = Number(rack.ripiani) * view.capacity(rack, pasta)
    if (inRack !== 10 * Number(pasta.pezzi_collo)) yield at('arredi', rack, 'spazio', `il 118 tiene ${inRack} pacchi di pasta: nella guida sono dieci colli, ${10 * Number(pasta.pezzi_collo)}`)
    yield * shelves('017', '10')
    const bottles = view.capacity(view.piece('017'), milk)
    if (5 * bottles < 24 || 4 * bottles - 24 >= 24) yield at('arredi', view.piece('017'), 'spazio', `un ripiano del 017 tiene ${bottles} bottiglie di latte: con le 24 della guida non torna`)
    for (const id of names('fresh-milk yogurt butter mozzarella cream')) yield * wrongProduct(view, id, 'forma', view.shownOn(id).has('017'), 'non sta nel frigo 017')
    yield * [...shelves('038', '6'), ...shelves('015', '5')]
  },
}, {
  group: 'Capienze',
  says: 'Su ogni arredo di sala i pezzi promessi ci stanno a grandezza vera, sotto l’altezza libera scritta nel catalogo, per ogni prodotto che può andarci. Dove sono troppo alti l’altezza li tiene fuori, e lo si vede da entrambe le parti.',
  * find(view) {
    let tried = 0, tooTall = 0
    for (const piece of view.onSale()) {
      const shelf = shelfOf(view, piece), onlyInGame: string[] = [], onlyByRule: string[] = []
      if (typeof shelf === 'string') yield at('arredi', piece, 'dati', `${piece.codice}: ${shelf}`)
      for (const product of view.products.values()) {
        const verdict = canStand(view, piece, product), admitted = view.shownOn(product.id).has(piece.codice)
        if ((verdict === 'yes') !== admitted) (admitted ? onlyInGame : onlyByRule).push(product.id)
        if (verdict === 'too tall') tooTall++
        if (verdict !== 'yes' || typeof shelf === 'string') continue
        tried++
        // di un ingombrante se ne vede uno solo (ME-88)
        const count = product.trasporto === 'ingombrante' ? 1 : view.capacity(piece, product)
        if (!holds(shelf, count, view.measures(product))) yield at('arredi', piece, 'spazio', `un ripiano del ${piece.codice} promette ${count} × ${product.id} (${view.measures(product).join(' × ')} cm), ma non ci stanno`)
      }
      if (onlyInGame.length) yield at('arredi', piece, undefined, `per il gioco nel ${piece.codice} stanno ${some(onlyInGame)}: per CA-12 no`)
      if (onlyByRule.length) yield at('arredi', piece, undefined, `per CA-12 nel ${piece.codice} stanno ${some(onlyByRule)}: per il gioco no`)
    }
    if (tried < 3500) yield { text: `solo ${tried} coppie di arredo e prodotto: dovrebbero essere più di 3.500` }
    if (tooTall < 50) yield { text: `solo ${tooTall} coppie tenute fuori dall’altezza: dovrebbero essere più di 50` }
  },
}]

export const products: readonly Check[] = [{
  group: 'Prodotti',
  says: '24 reparti con dieci prodotti ciascuno, con i nomi e la tappa della guida (35, 36). «Bevande» ne ha quattro in più, i soli chiesti da Manuel.',
  * compare(view) {
    const all = [...view.products.values()]
    for (const { name, stage, products: wanted } of view.guide().departments) {
      const department = [...view.departments.values()].find((row) => row.nome_it === name)
      if (!department) {
        yield { file: 'reparti.csv', column: 'nome_it', text: `manca «${name}»` }
        continue
      }
      const inside = all.filter((product) => product.reparto === department.id), fromGuide = inside.filter((product) => product.variante === 'no' && product.fonte !== 'manuel')
      for (const [i, one] of wanted.entries()) {
        const right = CLEARER[one.toLowerCase()] ?? one.toLowerCase(), found = fromGuide[i]
        if (!found) yield at('reparti', department, 'prodotti', `manca «${right}»: nella guida i prodotti sono ${wanted.length}`)
        else if (found.nome_it.toLowerCase() !== right) yield at('prodotti', found, 'nome_it', `«${found.nome_it}»: nella guida, a questo posto di «${name}», c’è «${right}»`)
      }
      for (const extra of fromGuide.slice(wanted.length)) yield at('prodotti', extra, 'reparto', `«${extra.nome_it}» non è fra i prodotti di «${name}» nella guida`)
      if (department.tappa !== stage) yield at('reparti', department, 'tappa', `${department.tappa}: nella guida è ${stage}`)
      for (const product of inside) if (product.tappa !== stage) yield at('prodotti', product, 'tappa', `${product.tappa}: nella guida «${name}» è della tappa ${stage}`)
      if (Number(department.prodotti) !== inside.length) yield at('reparti', department, 'prodotti', `${department.prodotti}: in prodotti.csv sono ${inside.length}`)
      const variants = inside.filter((product) => product.variante === 'sì').length
      if (Number(department.varianti) !== variants) yield at('reparti', department, 'varianti', `${department.varianti}: in prodotti.csv sono ${variants}`)
    }
    const asked = all.filter((product) => product.fonte === 'manuel')
    if (asked.map((product) => product.nome_it).sort().join() !== ASKED_BY_MANUEL.join() || asked.some((product) => product.reparto !== 'dept-drinks')) {
      yield { file: 'prodotti.csv', column: 'fonte', text: `chiesti da Manuel sono solo ${ASKED_BY_MANUEL.join(', ')}, in «Bevande»` }
    }
    for (const [file, what, count, wanted] of [['reparti', 'reparti', view.departments.size, 24], ['prodotti', 'prodotti di base', view.basic.length, 244], ['prodotti', 'prodotti in tutto', view.products.size, 289]] as const) {
      if (count !== wanted) yield { file: `${file}.csv`, text: `${count} ${what} invece di ${wanted}` }
    }
  },
}, {
  group: 'Prodotti',
  says: '45 varianti: da tre a quattro per ogni secondo e terzo anello delle sette famiglie, tutte della fase 5. Nessuna chiede una forma nuova.',
  * find(view) {
    if (view.variants.length !== 45) yield { file: 'prodotti.csv', column: 'variante', text: `${view.variants.length} varianti invece di 45` }
    const counts = tally(view.variants.map((product) => ringKey(product.nodo, Number(product.anello))))
    const wanted = VARIANT_NODES.flatMap((node) => [ringKey(node, 2), ringKey(node, 3)])
    for (const key of new Set([...wanted, ...counts.keys()])) {
      const count = counts.get(key) ?? 0
      if (!wanted.includes(key) ? count > 0 : count < 3 || count > 4) yield { file: 'prodotti.csv', column: 'anello', text: `${key}: ${count} varianti, ${wanted.includes(key) ? 'dovrebbero essere 3 o 4' : 'non dovrebbe averne'}` }
    }
    const shapes = new Set(view.basic.map((product) => product.forma))
    for (const product of view.variants) {
      if (product.fase !== '5') yield at('prodotti', product, 'fase', `${product.fase}: le varianti sono della fase 5`)
      if (!shapes.has(product.forma)) yield at('prodotti', product, 'forma', `«${product.forma}» non la usa nessun prodotto di base`)
    }
    for (const product of view.basic) if (product.anello !== '1') yield at('prodotti', product, 'anello', `${product.anello}: un prodotto di base si apre con il primo anello`)
  },
}, {
  group: 'Prodotti',
  says: 'Etichette in maiuscolo, al massimo 14 caratteri, anche quelle dei materiali.',
  * find(view) {
    for (const [file, row] of everyGoods(view)) for (const column of ['etichetta_it', 'etichetta_en'] as const) {
      const label = row[column]
      if ([...label].length > 14) yield at(file, row, column, `«${label}» ha ${[...label].length} caratteri`)
      if (label !== label.toUpperCase()) yield at(file, row, column, `«${label}» va in maiuscolo`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Due prodotti con la stessa forma e lo stesso colore non stanno mai vicini: né nello stesso reparto, né in due reparti che si aprono con lo stesso nodo o che hanno un arredo consigliato in comune.',
  * find(view) {
    const alike = new Map<string, Product[]>()
    for (const product of view.products.values()) alike.set(`${product.forma} ${product.colore}`, [...(alike.get(`${product.forma} ${product.colore}`) ?? []), product])
    for (const [look, group] of alike) for (const [one, other] of pairs(group)) {
      const [a, b] = [one, other].map((product) => need(view.departments.get(product.reparto), `il reparto ${product.reparto}`))
      if (a === b || share(a.nodi, b.nodi) || share(a.arredo_consigliato, b.arredo_consigliato)) yield at('prodotti', other, 'colore', `${other.id} e ${one.id} (riga ${view.files.prodotti.rows.indexOf(one) + 2}) sono vicini e uguali: ${look}`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Il colore di ogni prodotto e di ogni materiale è uno dei venti nomi del cap. 9.',
  * compare(view) {
    const table = view.chapterTable(9, 'I colori della merce').flat().join(' '), colors = new Set([...table.matchAll(/([a-z][a-z ]*[a-z])\**\s`#/g)].map(([, name]) => name))
    if (colors.size !== 20) yield { text: `nel cap. 9 leggo ${colors.size} colori della merce invece di 20` }
    for (const [file, row] of everyGoods(view)) if (!colors.has(row.colore)) yield at(file, row, 'colore', `«${row.colore}» non è fra i colori del cap. 9`)
  },
}, {
  group: 'Prodotti',
  says: 'Chi non è grande come la sua forma dice le sue misure in centimetri: tre numeri, da un quarto a 2,7 volte quelli della forma.',
  * find(view) {
    for (const product of view.products.values()) {
      const own = view.data(product).get('misure')?.split('x')
      if (!own) continue
      const shape = need(view.shapes.get(product.forma), `la forma ${product.forma}`), base = [shape.larga_cm, shape.profonda_cm, shape.alta_cm]
      // in decimi: 27 volte un decimo della forma, senza numeri con la virgola
      const wrong = own.length !== 3 || own.some((size, i) => 4 * Number(size) < Number(base[i]) || 10 * Number(size) > 27 * Number(base[i]))
      if (wrong) yield at('prodotti', product, 'dati', `«misure=${own.join('x')}»: la sua forma è ${base.join('x')}, e ogni misura può andare da un quarto a 2,7 volte`)
      else if (own.every((size, i) => Number(size) === Number(base[i]))) yield at('prodotti', product, 'dati', `«misure=${own.join('x')}»: è grande come la sua forma, non serve scriverlo`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Ogni prodotto dice quanto è richiesto: alta, media o bassa, e ogni reparto ne ha almeno uno ad alta. Un gruppo di prodotti simili ne ha almeno due e porta l’id di uno di loro.',
  * find(view) {
    const groups = new Map<string, Product[]>()
    for (const product of view.products.values()) {
      if (!Object.hasOwn(DEMAND, product.richiesta)) yield at('prodotti', product, 'richiesta', `«${product.richiesta}» non è alta, media o bassa`)
      const group = view.data(product).get('simili')
      if (group !== undefined) groups.set(group, [...(groups.get(group) ?? []), product])
    }
    for (const [group, members] of groups) {
      if (members.length < 2) yield at('prodotti', members[0], 'dati', `«simili=${group}»: nel gruppo c’è solo lui`)
      if (!members.some(({ id }) => id === group)) yield at('prodotti', members[0], 'dati', `«simili=${group}»: il gruppo porta l’id di uno dei suoi prodotti`)
    }
    for (const department of view.departments.values()) {
      if (![...view.products.values()].some((product) => product.reparto === department.id && product.richiesta === 'alta')) yield at('reparti', department, undefined, `«${department.nome_it}» non ha prodotti ad alta richiesta`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Costi e prezzi scritti nella guida sono rispettati (10, 23, 37, 39, 56, 57, 65).',
  * find(view) {
    for (const [id, [pieces, cost]] of Object.entries(CRATES_FROM_GUIDE)) {
      const product = view.product(id)
      yield * wrongProduct(view, id, 'pezzi_collo', Number(product.pezzi_collo) === pieces, `${product.pezzi_collo}: nella guida un collo ne ha ${pieces}`)
      yield * wrongProduct(view, id, 'costo', costOf(product) * pieces === cost, `${product.costo}: nella guida un collo da ${pieces} costa ${(cost / 100).toFixed(2)} €`)
    }
    for (const [id, price] of Object.entries(PRICES_FROM_GUIDE)) yield * wrongProduct(view, id, 'prezzo', priceOf(view.product(id)) === price, `${view.product(id).prezzo}: nella guida è ${(price / 100).toFixed(2)}`)
    const pasta = view.product('spaghetti')
    yield * wrongProduct(view, 'spaghetti', 'costo', priceOf(pasta) - costOf(pasta) === 40, `${pasta.costo}: nella guida un pacco lascia 0,40 €`)
    yield * wrongProduct(view, 'lamps', 'costo', costOf(view.product('lamps')) === 1000, `${view.product('lamps').costo}: nella guida è 10.00`)
    const spent = (basket: Readonly<Record<string, number>>): number => sum(Object.entries(basket).map(([id, count]) => priceOf(view.product(id)) * count))
    const elena = spent({ 'fresh-milk': 1, 'coffee': 1, 'cookies': 1, 'cereal': 1 }), marco = spent({ 'fresh-milk': 2, 'spaghetti': 3, 'tomatoes': 1, 'cookies': 1, 'chocolate': 1 })
    if (elena !== 1300) yield { file: 'prodotti.csv', column: 'prezzo', text: `la spesa di Elena fa ${(elena / 100).toFixed(2)} €, nella guida 13.00` }
    if (marco !== 1400) yield { file: 'prodotti.csv', column: 'prezzo', text: `la spesa di Marco fa ${(marco / 100).toFixed(2)} €, nella guida 14.00` }
  },
}, {
  group: 'Prodotti',
  says: 'Ogni prodotto si vende con un margine fra il 30% e il 60%. Le tre eccezioni sono obbligate dalla guida: spaghetti, pomodori, latte fresco.',
  * find(view) {
    for (const product of view.products.values()) {
      const price = priceOf(product), left = price - costOf(product), inside = 10 * left >= 3 * price && 10 * left <= 6 * price, odd = ODD_MARGINS.includes(product.id)
      if (inside === odd) yield at('prodotti', product, 'prezzo', odd ? `${product.id} non è più un’eccezione` : `${product.id} lascia il ${((100 * left) / price).toFixed(1)}%`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Margine e prezzo medio di ogni reparto, pesati con la richiesta, sono quelli voluti dal cap. 5: al massimo 5 punti e il 20% di scarto.',
  * compare(view) {
    // la tabella di SO-12 ha due reparti per riga: nome, margine, prezzo medio
    const wanted = new Map(view.chapterTable(5, 'Quanto margine lascia il prezzo consigliato').flatMap((cells) => [cells.slice(0, 3), cells.slice(3, 6)])
      .map(([name, margin, price]): [string, { margin: number; price: number }] => [name, { margin: Number(margin.replace('%', '')), price: 100 * Number(price.replace(' €', '').replaceAll('.', '').replace(',', '.')) }]))
    for (const name of wanted.keys()) if (![...view.departments.values()].some((row) => row.nome_it === name)) yield { file: 'reparti.csv', column: 'nome_it', text: `manca «${name}», che nel cap. 5 c’è` }
    for (const department of view.departments.values()) {
      const target = wanted.get(department.nome_it), inside = view.basic.filter((product) => product.reparto === department.id)
      if (!target) {
        yield at('reparti', department, 'nome_it', `«${department.nome_it}» non è nella tabella di SO-12`)
        continue
      }
      const weighed = (value: (product: Product) => number): number => sum(inside.map((product) => (DEMAND[product.richiesta] ?? 0) * value(product))) / sum(inside.map((product) => DEMAND[product.richiesta] ?? 0))
      const price = weighed(priceOf), margin = 100 * (1 - weighed(costOf) / price)
      if (Math.abs(margin - target.margin) > 5) yield at('reparti', department, undefined, `«${department.nome_it}» lascia in media il ${margin.toFixed(1)}%, SO-12 vuole il ${target.margin}%`)
      if (Math.abs(price / target.price - 1) > 0.2) yield at('reparti', department, undefined, `un pezzo di «${department.nome_it}» costa in media ${(price / 100).toFixed(2)} €, SO-12 vuole ${(target.price / 100).toFixed(2)}`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Il mezzo di trasporto segue l’ingombro, e tornano gli esempi della guida (40). Un collo non supera 30 di spazio, salvo gli ingombranti, che viaggiano uno per collo. Gli ingombranti sono 18: televisori, grandi elettrodomestici, mobili e biciclette.',
  * find(view) {
    for (const product of view.products.values()) {
      const size = hundredths(product.ingombro), right = carriedBy(size), pieces = Number(product.pezzi_collo)
      if (product.trasporto !== right) yield at('prodotti', product, 'trasporto', `«${product.trasporto}»: un pezzo da ${product.ingombro} si porta con «${right}» (CA-23)`)
      if (right === 'ingombrante' ? pieces !== 1 : size * pieces > 3000) yield at('prodotti', product, 'pezzi_collo', right === 'ingombrante' ? `${pieces}: un ingombrante viaggia da solo` : `un collo da ${pieces} occupa ${(size * pieces) / 100}: al massimo 30`)
    }
    for (const [id, right] of Object.entries(CARRIED_FROM_GUIDE)) yield * wrongProduct(view, id, 'trasporto', view.product(id).trasporto === right, `«${view.product(id).trasporto}»: nella guida è «${right}»`)
    const bulky = tally([...view.products.values()].filter((product) => product.trasporto === 'ingombrante').map((product) => product.reparto))
    for (const department of new Set([...Object.keys(BULKY), ...bulky.keys()])) {
      if ((bulky.get(department) ?? 0) !== (BULKY[department] ?? 0)) yield { file: 'prodotti.csv', column: 'trasporto', text: `${department}: ${bulky.get(department) ?? 0} ingombranti invece di ${BULKY[department] ?? 0}` }
    }
  },
}, {
  group: 'Prodotti',
  says: 'Ogni prodotto ha, nella sua fase o prima, almeno un arredo che lo espone e uno che lo conserva: forma ammessa, temperatura giusta, abbastanza altezza, almeno un pezzo per ripiano.',
  * find(view) {
    for (const product of view.products.values()) {
      const ready = (places: Iterable<string>): boolean => [...places].some((code) => phaseOf(view.piece(code)) <= phaseOf(product))
      if (!ready(view.shownOn(product.id))) yield at('prodotti', product, 'fase', `nella fase ${product.fase} ${product.id} non si può esporre da nessuna parte`)
      if (!ready(view.keptIn(product.id))) yield at('prodotti', product, 'fase', `nella fase ${product.fase} ${product.id} non si può conservare da nessuna parte`)
      const department = need(view.departments.get(product.reparto), `il reparto ${product.reparto}`)
      if (product.ambiente !== department.ambiente) yield at('prodotti', product, 'ambiente', `«${product.ambiente}»: il suo reparto è «${department.ambiente}»`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Chi apre un prodotto apre anche dove metterlo: almeno un arredo adatto arriva dallo stesso nodo, da uno che gli sta prima o dalla partenza, nella fase del prodotto o prima. Fanno eccezione «Latticini» e «Surgelati», e i loro anelli dicono quale nodo manca.',
  * find(view) {
    const without = new Map<string, Product>()
    for (const product of view.products.values()) {
      const atStart = product.nodo === 'partenza', have = atStart ? view.atStart() : view.available(view.withRequired(new Map([[product.nodo, Number(product.anello)]])))
      const ready = [...view.shownOn(product.id)].some((code) => have.has(code) && phaseOf(view.piece(code)) <= phaseOf(product))
      if (!ready) without.set(ringKey(product.nodo, Number(product.anello)), product)
    }
    for (const [key, product] of without) if (!WITHOUT_FURNITURE.includes(key)) yield at('prodotti', product, 'nodo', `${key}: apre ${product.id}, ma nessun arredo dove metterlo`)
    for (const key of WITHOUT_FURNITURE) {
      if (!without.has(key)) yield { file: 'nodi.csv', text: `${key} non è più un’eccezione: il suo arredo c’è già` }
      const ring = view.rings().find(({ node, number }) => ringKey(node.id, number) === key)
      if (ring && ring.needs === '') yield at('nodi', ring.node, `dati_${ring.number}`, 'non dice quale nodo apre il suo arredo: manca «serve=»')
    }
  },
}, {
  group: 'Prodotti',
  says: 'Ogni prodotto si può esporre in uno degli arredi consigliati per il suo reparto.',
  * find(view) {
    for (const product of view.products.values()) {
      const suggested = need(view.departments.get(product.reparto), `il reparto ${product.reparto}`).arredo_consigliato
      if (!codes(suggested).some((code) => view.shownOn(product.id).has(code))) yield at('prodotti', product, 'forma', `${product.id} non sta in nessuno degli arredi consigliati per il suo reparto: ${suggested}`)
    }
  },
}, {
  group: 'Prodotti',
  says: 'Ogni forma ha almeno un prodotto o un materiale, e quanti prodotti e quale prima fase coincidono. Quella di un materiale sta solo nelle casse, le altre mai. Ogni arredo che espone merce ha almeno un prodotto adatto nella sua fase o prima.',
  * find(view) {
    for (const [file, row] of everyGoods(view)) if (!view.shapes.has(row.forma)) yield at(file, row, 'forma', `«${row.forma}» non è in forme.csv`)
    for (const shape of view.shapes.values()) {
      const inside = [...view.products.values()].filter((product) => product.forma === shape.id), supplies = [...view.supplies.values()].filter((supply) => supply.forma === shape.id)
      const using = [...inside, ...supplies], first = String(Math.min(...using.map(phaseOf)))
      if (using.length === 0) yield at('forme', shape, 'id', `nessun prodotto e nessun materiale usa ${shape.id}`)
      else if (shape.fase !== first) yield at('forme', shape, 'fase', `${shape.fase}: la prima cosa che la usa è della fase ${first}`)
      if (Number(shape.prodotti) !== inside.length) yield at('forme', shape, 'prodotti', `${shape.prodotti}: in prodotti.csv sono ${inside.length}`)
      const variants = inside.filter((product) => product.variante === 'sì').length
      if (Number(shape.varianti) !== variants) yield at('forme', shape, 'varianti', `${shape.varianti}: in prodotti.csv sono ${variants}`)
      const right = supplies.length ? view.checkouts() : view.onSale(), wrong = codes(shape.arredi_adatti).filter((code) => !right.some((piece) => piece.codice === code))
      if (wrong.length) yield at('forme', shape, 'arredi_adatti', `${wrong.join(', ')} ${supplies.length ? 'non è una cassa' : 'non espone merce'}`)
    }
    for (const piece of view.onSale()) {
      if (![...view.holds(piece.codice)].some((id) => phaseOf(view.product(id)) <= phaseOf(piece))) yield at('arredi', piece, 'fase', `nella fase ${piece.fase} il ${piece.codice} «${piece.nome_it}» non ha niente da esporre`)
    }
  },
}]

export const supplies: readonly Check[] = [{
  group: 'Materiali',
  says: 'Ogni cassa, con il cassiere o automatica, ha un ripiano che tiene 500 buste di carta, cinque colli; l’isola da quattro ne ha uno per cassa. Nessun altro arredo delle casse tiene qualcosa.',
  * find(view) {
    const bags = need(view.supplies.get(BAGS), `il materiale ${BAGS}`)
    for (const code of codes(CHECKOUTS)) {
      const piece = view.piece(code), units = view.capacity(piece, bags), shelves = view.data(piece).get('terminali') ?? '1'
      if (!view.shownOn(BAGS).has(code)) yield at('arredi', piece, 'ripiani', `nel ${code} le buste di carta non ci stanno`)
      else if (piece.ripiani !== shelves) yield at('arredi', piece, 'ripiani', `${piece.ripiani}: al ${code} ne servono ${shelves}, uno per ogni cassa`)
      else if (units !== IN_ONE_CHECKOUT) yield at('arredi', piece, 'spazio', `un ripiano del ${code} tiene ${units} buste di carta: devono essere ${IN_ONE_CHECKOUT}`)
    }
    for (const piece of view.checkouts()) if (!codes(CHECKOUTS).includes(piece.codice)) yield at('arredi', piece, 'spazio', `il ${piece.codice} «${piece.nome_it}» non è una cassa: non tiene niente`)
    if (5 * Number(bags.pezzi_collo) !== IN_ONE_CHECKOUT) yield at('materiali', bags, 'pezzi_collo', `${bags.pezzi_collo}: ${IN_ONE_CHECKOUT} buste sono cinque colli`)
  },
}, {
  group: 'Materiali',
  says: 'Ogni materiale si può conservare in un arredo da deposito della sua fase o di una prima, e un suo collo occupa al massimo 30 di spazio.',
  * find(view) {
    for (const supply of view.supplies.values()) {
      if (![...view.keptIn(supply.id)].some((code) => phaseOf(view.piece(code)) <= phaseOf(supply))) yield at('materiali', supply, 'fase', `nella fase ${supply.fase} ${supply.id} non si può conservare da nessuna parte`)
      const crate = hundredths(supply.ingombro) * Number(supply.pezzi_collo)
      if (crate > 3000) yield at('materiali', supply, 'pezzi_collo', `un collo da ${supply.pezzi_collo} occupa ${crate / 100}: al massimo 30`)
    }
  },
}]
