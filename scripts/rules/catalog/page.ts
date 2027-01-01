// Le tabelle e le frasi di docs/CATALOGO.md che si ricavano dagli otto file. Si confrontano cella per cella, e si possono riscrivere con
// `npm run catalog -- --page`. Le parole scritte a mano, come il significato di una colonna, restano come sono.
import { GROUPS, tally, type Check } from './check'
import { anyRows, codes, FILE_NAMES, list, words, type FileName, type Row } from './csv'
import type { Problem } from './problems'
import { cellsOf, hundredths, need, type View } from './view'

/** Una cosa della pagina che non è come nei file. `fix` dice quale pezzo del testo cambiare, e con che cosa: manca se una parte è scritta a mano. */
export interface Difference { readonly problem: Problem; readonly fix?: { readonly from: number; readonly to: number; readonly text: string } }
/** Le celle di una riga. `null` è una cella scritta a mano. */
type Cells = readonly (string | null)[]
interface PageTable {
  /** La prima riga, com'è nella pagina: fa riconoscere la tabella. */
  readonly head: string
  /** Le righe che ci devono essere. `now` sono quelle che ci sono: serve dove gli esempi sono scelti a mano. */
  readonly rows: (now: readonly (readonly string[])[]) => readonly Cells[]
  /** La colonna che fa riconoscere una riga, contata da 0. */
  readonly key?: number
}
/** Una frase con dei valori in mezzo. Comincia e finisce sempre con parole fisse, e fra un valore e l'altro ce n'è almeno una: è così che si trova. */
interface Sentence { readonly words: readonly string[]; readonly values: readonly string[] }
const say = (fixed: TemplateStringsArray, ...values: readonly (string | number)[]): Sentence => ({ words: fixed, values: values.map(String) })

// ---------------------------------------------------------------- come si scrivono le cose nella pagina
const PHASES = ['1', '2', '3', '4', '5']
const COUNTED = 'zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici'.split(' ')
const inWords = (count: number): string => COUNTED[count] ?? String(count)
/** Nella pagina l'apostrofo è dritto, nei file è tondo. */
const straight = (text: string): string => text.replaceAll('’', '\'')
/** Un nome in mezzo a una frase. Le sigle restano maiuscole. */
const small = (name: string): string => (/^\p{Lu}\P{Ll}/u.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1))
const thousands = (whole: number): string => String(whole).replace(/\B(?=(\d{3})+$)/g, '.')
const money = (cents: number): string => `${thousands(Math.floor(cents / 100))},${String(cents % 100).padStart(2, '0')}`
const decimal = (cents: number): string => String(cents / 100).replace('.', ',')
const percent = (share: number): string => `${(100 * share).toFixed(1).replace('.', ',')}%`
const bold = (text: string | number): string => `**${text}**`
/** Zero si legge meglio come un trattino. */
const orDash = (count: number | string | undefined): string => (count ? String(count) : '–')
const joined = (things: readonly string[]): string => (things.length < 2 ? things.join('') : `${things.slice(0, -1).join(', ')} e ${things.at(-1)}`)
/** `001 002 003 005` si legge «001–003, 005»; due di seguito restano due. */
function ranges(all: Iterable<string>): string {
  const sorted = [...all].map(Number).sort((a, b) => a - b), code = (number: number): string => String(number).padStart(3, '0'), parts: string[] = []
  for (let i = 0; i < sorted.length;) {
    let last = i
    while (sorted[last + 1] === sorted[last] + 1) last++
    parts.push(...(last - i > 1 ? [`${code(sorted[i])}–${code(sorted[last])}`] : sorted.slice(i, last + 1).map(code)))
    i = last + 1
  }
  return parts.join(', ')
}

const TRANSPORT: readonly (readonly [way: string, size: string])[] = [['mano', 'fino a 3,5'], ['cestino', 'più di 3,5, fino a 8'], ['carrello', 'più di 8, meno di 20'], ['ingombrante', 'da 20 in su']]
const STANDS = ['pavimento', 'parete', 'soffitto', 'sopra', 'a-terra', 'passaggio', 'esterno', 'piazzale']
/** I quattro prodotti che CA-27 porta come esempio di proporzioni diverse. */
const ODD_SHAPES = ['tablets', 'nightstands', 'armchairs', 'rugs']
/** Gli esempi di CA-E2 e CA-E5. */
const IN_A_MODULE = ['tomatoes', 'fresh-milk', 'spaghetti', 'plush-toys', 'smartphones', 'televisions', 'washing-machines']
const CARRIED = ['fresh-milk', 'smartphones', 'televisions', 'washing-machines']

/** Le parole di `dati` di un file, e i valori che hanno. */
export function wordsIn(view: View, file: FileName): Map<string, string[]> {
  const found = new Map<string, string[]>(), columns = view.files[file].columns.filter((column) => /^dati(_\d)?$/.test(column))
  for (const row of anyRows(view.files, file)) for (const column of columns) for (const [word, value] of words(row[column])) found.set(word, [...(found.get(word) ?? []), value])
  return found
}

// ---------------------------------------------------------------- le tabelle
function tablesOf(view: View): PageTable[] {
  const furniture = [...view.furniture.values()], all = [...view.products.values()], nodes = [...view.nodes.values()], shapes = [...view.shapes.values()]
  const title = (code: string): string => `${small(view.piece(code).nome_it)} (${code})`
  const opener = (node: string): string => (node === 'partenza' ? 'dalla partenza' : `«${need(view.nodes.get(node), `il nodo ${node}`).nome_it}»`)
  const totals = (label: string, counts: readonly (number | string)[]): string[] => [bold(label), ...counts.map((count) => (count === '' ? '' : bold(count)))]
  const byPhase = (rows: readonly { readonly fase: string }[]): string[] => {
    const counts = tally(rows.map((row) => row.fase))
    return PHASES.map((phase) => orDash(counts.get(phase)))
  }
  const kits = kitsOf(view), firstPhase = (pieces: readonly Row<'arredi'>[]): string => String(Math.min(...pieces.map((piece) => Number(piece.fase))))

  return [{
    head: 'File | Righe | Che cosa contiene', rows: () => FILE_NAMES.map((file) => [`\`${file}.csv\``, String(view.files[file].rows.length), null]),
  }, {
    head: 'Che cosa | L\'`id` comincia con | Esempi',
    rows: (now) => {
      const known = new Set([...FILE_NAMES.flatMap((file) => anyRows(view.files, file).map((row) => row.id)), ...kits.keys()])
      return now.map(([, , examples]) => [null, null, examples.split(', ').filter((example) => known.has(example.replaceAll('`', ''))).join(', ')])
    },
  }, {
    // una riga con il nome di un file, poi le sue parole
    head: 'Parola | Esempio | In quante voci | Che cosa vuol dire',
    rows: (now) => {
      let used = new Map<string, string[]>()
      return now.map(([said, example]): Cells => {
        const file = /^\*\*(\w+)\.csv\*\*/.exec(said)?.[1]
        if (file) {
          used = wordsIn(view, file as FileName)
          return [null, '', '', '']
        }
        const values = [...said.matchAll(/`([^`]+)`/g)].map(([, word]) => used.get(word) ?? []), counts = [...new Set(values.map((some) => some.length))], shown = example.replaceAll('`', '')
        const real = values.flat().some((value) => value === shown || (shown.includes(',') && value.includes(shown)))
        return [null, real ? null : `\`${values[0][0] ?? ''}\``, counts.length === 1 ? String(counts[0]) : values.map((some) => some.length).join(', '), null]
      })
    },
  }, {
    head: '`posa` | Quanti | Esempi',
    rows: (now) => STANDS.map((stand, i): Cells => {
      const examples = [...(now[i]?.[2] ?? '').matchAll(/\((\d{3})\)/g)].map(([, code]) => code).filter((code) => view.furniture.get(code)?.posa === stand)
      return [stand, String(furniture.filter((piece) => piece.posa === stand).length), examples.map(title).join(', ')]
    }),
  }, {
    head: 'Arredo | La sua regola',
    rows: () => {
      const [bagging, lift, carts, crossing] = ['117', '135', '177', '271'].map((code) => view.piece(code)), name = (piece: Row<'arredi'>): string => `${piece.nome_it} (${piece.codice})`, more = view.data(carts), price = (euro: string | undefined): string => thousands(Number(euro))
      return [
        [name(bagging), `Vale per la cassa con cassiere che tocca (${ranges(codes(view.data(bagging).get('tocca') ?? ''))})`],
        [name(lift), `Il prezzo comprende due piani. Ogni altro piano costa ${price(view.data(lift).get('prezzo-piano'))} €`],
        [name(carts), `Una voce sola in due misure: ${more.get('carrelli')} carrelli in ${carts.largo} caselle a ${price(carts.prezzo)} €, oppure ${more.get('media-carrelli')} carrelli in ${more.get('media-largo')} caselle a ${price(more.get('media-prezzo'))} €`],
        [name(crossing), 'Su una corsia a doppio senso si allunga da solo, allo stesso prezzo'],
      ]
    },
  }, {
    head: '`trasporto` | Ingombro di un pezzo | Prodotti | Esempi',
    rows: (now) => TRANSPORT.map(([way, size], i) => {
      const inside = all.filter((product) => product.trasporto === way), names = new Set(inside.map((product) => small(product.nome_it)))
      return [way, size, String(inside.length), (now[i]?.[3] ?? '').split(', ').filter((name) => names.has(name)).join(', ')]
    }),
  }, {
    head: 'Reparto | Tappa | Fase | Lo apre | Arredi consigliati | Prezzi in euro | Margine medio',
    rows: () => [...view.departments.values()].map((department) => {
      const inside = view.basic.filter((product) => product.reparto === department.id), prices = inside.map((product) => hundredths(product.prezzo)), openers = list(department.nodi)
      const branch = view.nodes.get(openers[0])?.ramo, margin = inside.reduce((sum, product) => sum + marginOf(product), 0) / inside.length
      return [
        department.nome_it, department.tappa, department.fase, openers.length < 5 ? openers.map(opener).join(', ') : `${inWords(openers.length)} nodi di «${branch}»`,
        department.arredo_consigliato.replaceAll('-', '–').replaceAll(',', ', '), `da ${money(Math.min(...prices))} a ${money(Math.max(...prices))}`, `${Math.round(100 * margin)}%`,
      ]
    }),
  }, {
    head: 'Nodo | Secondo anello | Terzo anello',
    rows: () => [...new Set(view.variants.map((product) => product.nodo))].map((node) => [
      need(view.nodes.get(node), `il nodo ${node}`).nome_it,
      ...['2', '3'].map((ring) => view.variants.filter((product) => product.nodo === node && product.anello === ring).map((product) => small(product.nome_it)).join(', ')),
    ]),
  }, {
    head: 'Ramo | In inglese | Punti | Nodi in fase 3 | In fase 4 | In fase 5',
    rows: () => {
      const points = (some: readonly Row<'nodi'>[]): number => some.reduce((sum, node) => sum + view.costs(node).reduce((a, b) => a + b, 0), 0)
      const branches = [...new Set(nodes.map((node) => node.ramo))].map((branch): Cells => {
        const inside = nodes.filter((node) => node.ramo === branch)
        return [branch, null, String(points(inside)), ...byPhase(inside).slice(2)]
      })
      return [...branches, totals('Totale', ['', points(nodes), ...byPhase(nodes).slice(2)])]
    },
  }, {
    head: 'Id | Nome | In inglese | Misura | Prezzo | Lo apre | Fase',
    rows: () => [...view.structure.values()].map((row) => {
      const size: Readonly<Record<string, string>> = { casella: '1 casella', bordo: row.largo === '1' ? '1 bordo' : `${row.largo} bordi`, pezzo: row.largo === '' ? '–' : `${row.largo} × ${row.profondo}` }
      const more = view.data(row).get('prezzo-piano'), rings = row.nodo === 'partenza' ? 1 : view.costs(need(view.nodes.get(row.nodo), `il nodo ${row.nodo}`)).length
      return [
        `\`${row.id}\``, row.nome_it, row.nome_en, row.misura.split(',').map((unit) => size[unit]).join(' o '), `${thousands(Number(row.prezzo))} €${more === undefined ? '' : `, più ${thousands(Number(more))} € per ogni piano oltre i primi due`}`,
        opener(row.nodo) + (rings > 1 ? `, anello ${row.anello}` : ''), row.fase,
      ]
    }),
  }, {
    head: 'Ruolo | Tipo | Postazione | Lo apre | Fase | Divisa di partenza',
    rows: () => [...view.roles.values()].map((role) => [role.nome_it, role.tipo === 'lavora' ? 'Lavora' : 'Decide', ranges(codes(role.postazione)), opener(role.nodo), role.fase, role.divisa]),
  }, {
    head: 'Fase | Arredi | Prodotti | Varianti | Materiali | Ruoli | Nodi | Struttura, insegne e terreni | Forme nuove | Famiglie di modelli nuove (`kit`)',
    rows: () => {
      const newKits = [...kits.values()].map((pieces) => ({ fase: firstPhase(pieces) }))
      const counted = [furniture, view.basic, view.variants, [...view.supplies.values()], [...view.roles.values()], nodes, [...view.structure.values()], shapes, newKits]
      const columns = counted.map(byPhase)
      return [...PHASES.map((phase, i) => [phase, ...columns.map((column) => column[i])]), totals('Totale', counted.map((rows) => rows.length))]
    },
  }, {
    head: 'Categoria | In inglese | Fase 1 | Fase 2 | Fase 3 | Fase 4 | Fase 5 | Totale',
    rows: () => {
      const categories = [...new Set(furniture.map((piece) => piece.categoria))].map((category): Cells => {
        const inside = furniture.filter((piece) => piece.categoria === category)
        return [category, null, ...byPhase(inside), String(inside.length)]
      })
      return [...categories, totals('Totale', ['', ...byPhase(furniture), furniture.length])]
    },
  }, {
    head: 'Fase | Arredi', rows: () => PHASES.map((phase) => [phase, ranges(furniture.filter((piece) => piece.fase === phase).map((piece) => piece.codice))]),
  }, {
    head: 'Fase | Confezioni nuove | Freschi nuovi | Oggetti nuovi | Famiglie di modelli già fatte che si riprendono',
    rows: () => {
      const groups = ['confezione', 'fresco', 'oggetto'], inPhase = (phase: string): string[] => {
        const taken = [...kits.values()].filter((pieces) => firstPhase(pieces) !== phase && pieces.some((piece) => piece.fase === phase))
        return [...groups.map((group) => orDash(shapes.filter((shape) => shape.fase === phase && shape.gruppo === group).length)), orDash(taken.length)]
      }
      return [...PHASES.map((phase) => [phase, ...inPhase(phase)]), totals('Totale', [...groups.map((group) => shapes.filter((shape) => shape.gruppo === group).length), ''])]
    },
  }, {
    // l'ordine e i nomi in italiano sono scritti a mano
    head: 'Famiglia di modelli | `kit` | Arredi | Quanti | Dalla fase | Parti che si colorano', key: 1,
    rows: (now) => {
      const shared = [...kits].filter(([, pieces]) => pieces.length > 1).map(([kit]) => kit), said = now.map((cells) => cells[1].replaceAll('`', ''))
      return [...said.filter((kit) => shared.includes(kit)), ...shared.filter((kit) => !said.includes(kit))].map((kit): Cells => {
        const pieces = need(kits.get(kit), kit)
        return [null, `\`${kit}\``, ranges(pieces.map((piece) => piece.codice)), String(pieces.length), firstPhase(pieces), orDash(list(pieces[0].parti_colorabili).join(', '))]
      })
    },
  }, {
    head: 'Fase | Forme nuove',
    rows: () => PHASES.map((phase) => [phase, shapes.filter((shape) => shape.fase === phase).map((shape) => small(shape.nome_it)).join(', ')]).filter(([, names]) => names !== ''),
  }, {
    head: 'Prodotto | Ingombro | Pezzi in un modulo',
    rows: () => IN_A_MODULE.map((id) => {
      const product = view.product(id)
      return [product.nome_it, decimal(hundredths(product.ingombro)), String(view.capacity(view.piece(product.ambiente === 'freddo' ? '124' : '118'), product))]
    }),
  }]
}

const kitsOf = (view: View): Map<string, Row<'arredi'>[]> => {
  const kits = new Map<string, Row<'arredi'>[]>()
  for (const piece of view.furniture.values()) kits.set(piece.kit, [...(kits.get(piece.kit) ?? []), piece])
  return kits
}
/** Quanto resta di ogni euro, pagata la merce. */
const marginOf = (product: Row<'prodotti'>): number => 1 - hundredths(product.costo) / hundredths(product.prezzo)

// ---------------------------------------------------------------- le frasi
function sentencesOf(view: View, checks: readonly Check[]): Sentence[] {
  const furniture = [...view.furniture.values()], all = [...view.products.values()], supplies = [...view.supplies.values()], shapes = [...view.shapes.values()], kits = kitsOf(view)
  const title = (code: string): string => `${small(view.piece(code).nome_it)} (${code})`, price = (id: string): number => hundredths(view.product(id).prezzo), euro = (code: string): number => Number(view.piece(code).prezzo)
  const count = <T>(things: readonly T[], right: (thing: T) => boolean): number => things.filter(right).length, group = (name: string): number => count(shapes, (shape) => shape.gruppo === name)
  const inStore = (climate: string): string => ranges(view.stockroom().filter((piece) => piece.ambiente === climate).map((piece) => piece.codice))
  const minutes = furniture.map((piece) => Number(piece.montaggio_minuti)).filter((minute) => minute > 0), nicest = furniture.reduce((best, piece) => (Number(piece.attrattiva) > Number(best.attrattiva) ? piece : best))
  const scenery = furniture.filter((piece) => view.data(piece).has('scena')).map((piece) => piece.codice), parts = [...new Set(furniture.flatMap((piece) => list(piece.parti_colorabili)))].sort()
  const odd = all.filter((product) => marginOf(product) < 0.3 - 1e-9 || marginOf(product) > 0.6 + 1e-9).sort((a, b) => marginOf(a) - marginOf(b))
  const labelled = count(all, (product) => view.shapes.get(product.forma)?.gruppo === 'confezione'), sized = all.filter((product) => view.data(product).has('misure')), stretched = new Set(sized.filter((product) => isStretched(view, product)).map((product) => product.id))
  const similar = all.map((product) => view.data(product).get('simili')).filter((value) => value !== undefined), wanted = (demand: string): number => count(all, (product) => product.richiesta === demand)
  const free = furniture.filter((piece) => piece.nodo === 'partenza'), freeStructure = [...view.structure.values()].filter((row) => row.nodo === 'partenza'), last = count(furniture, (piece) => piece.fase === '5')
  const single = [...kits.values()].filter((pieces) => pieces.length === 1).map(([piece]) => piece.codice).sort()

  const pasta = view.product('spaghetti'), milk = view.product('fresh-milk'), fridge = view.piece('017'), rack = view.piece('118'), inShelf = view.capacity(fridge, milk), forMilk = Math.floor(24 / inShelf)
  const [small1, large1] = [view.piece('001'), view.piece('002')], extra = euro('002') - 2 * euro('001'), gain = price('spaghetti') - hundredths(pasta.costo), inRack = Number(rack.ripiani) * view.capacity(rack, pasta)
  const bags = view.goods('paper-bags'), checkout = view.piece('108'), inCheckout = view.capacity(checkout, bags)
  const elena = price('fresh-milk') + price('coffee') + price('cookies') + price('cereal'), marco = 2 * price('fresh-milk') + 3 * price('spaghetti') + price('tomatoes') + price('cookies') + price('chocolate')

  return [
    say`voce per voce: ${furniture.length} arredi, ${view.basic.length} prodotti e ${view.variants.length} varianti, ${supplies.length === 1 ? 'un materiale' : `${supplies.length} materiali`}, ${view.roles.size} ruoli, ${view.nodes.size} nodi dell'albero.`,
    say`| I ${view.basic.length} prodotti e le ${view.variants.length} varianti: etichetta`,
    say`il frigo per bevande (021) ha \`${view.piece('021').dati}\`. Elenchi`,
    say`per temperatura. Normale: ${inStore('normale')}. Freddo: ${inStore('freddo')}. Gelo: ${inStore('gelo')}.`,
    say`al ritmo del 100%. ${furniture.length - minutes.length} arredi hanno 0 minuti: sono pronti appena pagati (CO-20). Gli altri ne chiedono da ${Math.min(...minutes)} a ${Math.max(...minutes)}. \`fase`,
    say`Ne hanno bisogno ${ranges(furniture.filter((piece) => piece.serve_addetto === 'sì').map((piece) => piece.codice))}. \`fase`,
    say`Si va da 0 a ${nicest.attrattiva}: lo scaffale piccolo (001) vale ${small1.attrattiva}, quello grande (002) ${large1.attrattiva}, la ${`${title(nicest.codice)} ${nicest.attrattiva}`}. \`fase`,
    say`Sono ${inWords(scenery.length)}: ${joined(scenery.map(title))}. La decisione 37`,
    say`In tutto i nomi sono ${parts.length}: ${parts.join(', ')}.`,
    say`la guida scrive sia il costo sia il prezzo, ${joined(odd.map((product) => `${small(product.nome_it)} (${percent(marginOf(product))})`))}. Quanto deve lasciare`,
    say`nella lingua del gioco. ${labelled} voci su ${all.length} hanno la scritta sulla confezione. Le altre ${all.length - labelled}, freschi`,
    say`· Forma e colore.** ${shapes.length} forme bastano per ${all.length + supplies.length} voci: ${group('confezione')} confezioni, ${group('fresco')} freschi, ${group('oggetto')} oggetti. Nello`,
    say`Le hanno ${sized.length} prodotti su ${all.length}. In ${stretched.size} di questi cambiano anche le proporzioni, non solo la grandezza: per esempio ${joined(ODD_SHAPES.filter((id) => stretched.has(id)).map((id) => small(view.product(id).nome_it)))}. \`fase`,
    say`\n${wanted('alta')} prodotti hanno richiesta alta, ${wanted('media')} media, ${wanted('bassa')} bassa. ${similar.length} hanno almeno un simile, in ${new Set(similar).size} gruppi. ${count(all, (product) => view.data(product).has('impulso'))} si comprano d'impulso.`,
    say`si possono comprare gli arredi ${joined(free.map((piece) => title(piece.codice)))}; i ${inWords(count(view.basic, (product) => product.reparto === 'dept-pantry' && product.nodo === 'partenza'))} prodotti della Dispensa; dei materiali ${joined(supplies.filter((supply) => supply.nodo === 'partenza').map((supply) => small(supply.nome_it)))}; della struttura ${joined(freeStructure.map((row) => small(row.nome_it)))}. *Perché`,
    say`Gli ultimi ${last} arredi sono gli uffici di chi decide`,
    say`Alla fine della fase 4 nel gioco ci sono quindi ${furniture.length - last} arredi su ${furniture.length}.`,
    say`il lavoro vero non sono ${furniture.length} arredi e ${all.length + supplies.length} fra prodotti e materiali, ma ${kits.size} famiglie e ${shapes.length} forme.`,
    say`\n${kits.size} famiglie per ${furniture.length} arredi: ${kits.size - single.length} ne contengono più di uno, ${single.length} sono pezzi unici.`,
    say`Altri ${single.length} arredi sono pezzi unici, uno per famiglia: ${single.map(title).join(', ')}.\n`,

    say`Uno scaffale piccolo (001) tiene ${view.capacity(small1, pasta)} pacchi di spaghetti, uno grande (002) ${view.capacity(large1, pasta)}. Due piccoli costano ${2 * euro('001')} €, uno grande ${euro('002')} €: ${extra} € in più. Con un margine di ${money(gain)} € a pacco li ripagano ${decimal((100 * 100 * extra) / gain)} vendite.`,
    say`Il frigo 017 ha ${fridge.ripiani} ripiani e ogni ripiano tiene ${inShelf} bottiglie di latte. Con ${forMilk} ripiani assegnati al latte ce ne stanno 24, un collo intero, e ne restano ${Number(fridge.ripiani) - forMilk} per gli altri prodotti.`,
    say`Uno scaffale industriale piccolo (118) ha ${rack.ripiani} moduli da ${rack.spazio}. Con gli spaghetti è pieno a ${inRack} pacchi, cioè ${inRack / Number(pasta.pezzi_collo)} colli da ${pasta.pezzi_collo}.`,
    say`Un pezzo solo: ${CARRIED.map((id) => `${small(view.product(id).nome_it)} → ${view.product(id).trasporto}`).join(', ')}.\n`,
    say`Elena: latte ${money(price('fresh-milk'))}, caffè ${money(price('coffee'))}, biscotti ${money(price('cookies'))} e cereali ${money(price('cereal'))} fanno ${money(elena)} €. Marco: due bottiglie di latte, tre pacchi di pasta da ${money(price('spaghetti'))}, pomodori ${money(price('tomatoes'))}, biscotti e cioccolato ${money(price('chocolate'))} fanno ${money(marco)} €.`,
    say`Un posto auto standard (260) costa ${thousands(euro('260'))} €. Con la colonnina (265, ${thousands(euro('265'))} €) diventa il «posto con ricarica» da ${thousands(euro('260') + euro('265'))} €.`,
    say`Una cassa compatta (108) ha un ripiano da ${checkout.spazio}, e una busta di carta ne occupa ${decimal(hundredths(bags.ingombro))}: ce ne stanno ${inCheckout}, cioè ${inCheckout / Number(bags.pezzi_collo)} colli da ${bags.pezzi_collo}. Un collo costa ${money(Number(bags.pezzi_collo) * hundredths(bags.costo))} €, una busta ${money(hundredths(bags.costo))} €.`,
    say`si ferma se qualcosa non torna. Sono ${checks.length} controlli.`,
  ]
}

/** Se un prodotto non è la sua forma soltanto più grande o più piccola: fra le tre misure cambia più di un decimo. */
function isStretched(view: View, product: Row<'prodotti'>): boolean {
  const shape = need(view.shapes.get(product.forma), `la forma ${product.forma}`), base = [shape.larga_cm, shape.profonda_cm, shape.alta_cm].map(Number), scales = view.measures(product).map((size, i) => size / base[i])
  return Math.max(...scales) - Math.min(...scales) > 0.1 + 1e-9
}

// ---------------------------------------------------------------- il confronto
const lineAt = (page: string, position: number): number => page.slice(0, position).split('\n').length
const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function* inSentence(page: string, { words: fixed, values }: Sentence): Generator<Difference> {
  const found = new RegExp(fixed.map(escaped).join('(.*?)'), 'd').exec(page), wanted = values.map(straight)
  if (!found?.indices) {
    yield { problem: { file: 'CATALOGO.md', text: `non trovo più la frase «${fixed.join('…').trim()}»` } }
    return
  }
  const fix = { from: found.index, to: found.index + found[0].length, text: fixed.map((some, i) => some + (wanted[i] ?? '')).join('') }
  for (const [i, value] of wanted.entries()) {
    if (found[i + 1] !== value) yield { problem: { file: 'CATALOGO.md', line: lineAt(page, found.indices[i + 1][0]), text: `c’è «${found[i + 1]}», dai file viene «${value}»` }, fix }
  }
}

function* inTable(page: string, table: PageTable): Generator<Difference> {
  const { head, key = 0 } = table, start = page.indexOf(`\n| ${head} |\n`) + 1, names = head.replaceAll('`', '').split(' | ')
  if (start === 0) {
    yield { problem: { file: 'CATALOGO.md', text: `non trovo più la tabella «${names.join(' | ')}»` } }
    return
  }
  // le righe della tabella, dopo la testata e la riga dei trattini
  const lines = page.slice(start).split('\n'), end = lines.findIndex((line) => !line.startsWith('|')), body: { line: string; from: number; number: number }[] = []
  let position = start
  for (const [i, line] of lines.slice(0, end < 0 ? undefined : end).entries()) {
    if (i > 1) body.push({ line, from: position, number: lineAt(page, position) })
    position += line.length + 1
  }
  const now = body.map(({ line }) => cellsOf(line)), wanted = table.rows(now).map((cells) => cells.map((cell) => (cell === null ? null : straight(cell))))
  const sameCount = now.length === wanted.length, matched = new Set<number>(), written = (cells: Cells): string => `| ${cells.join(' | ')} |`
  let previous = position - 1
  for (const [i, cells] of wanted.entries()) {
    const at = sameCount ? i : now.findIndex((row) => row[key] === cells[key]), row = now[at]
    if (row === undefined) {
      const complete = !cells.includes(null), after = matched.size ? previous : (body[0]?.from ?? position) - 1
      yield { problem: { file: 'CATALOGO.md', line: lineAt(page, start), text: `nella tabella manca la riga «${cells[key]}»${complete ? '' : ', che ha delle parole da scrivere a mano'}` }, fix: complete ? { from: after, to: after, text: `\n${written(cells)}` } : undefined }
      continue
    }
    matched.add(at)
    previous = body[at].from + body[at].line.length
    const fix = { from: body[at].from, to: previous, text: written(cells.map((cell, k) => cell ?? row[k])) }
    for (const [k, cell] of cells.entries()) if (cell !== null && row[k] !== cell) yield { problem: { file: 'CATALOGO.md', line: body[at].number, column: names[k], text: `c’è «${row[k]}», dai file viene «${cell}»` }, fix }
  }
  for (const [i, { line, from, number }] of body.entries()) if (!sameCount && !matched.has(i)) yield { problem: { file: 'CATALOGO.md', line: number, text: `nei file «${now[i][key]}» non c’è` }, fix: { from: from - 1, to: from + line.length, text: '' } }
}

/** L'elenco dei controlli, un gruppo dopo l'altro. */
function* inChecks(page: string, checks: readonly Check[]): Generator<Difference> {
  const wanted = `\n\n${GROUPS.map((group) => `**${group}**\n\n${checks.filter((check) => check.group === group).map(({ says }) => `- ${straight(says)}`).join('\n')}`).join('\n\n')}\n\n---\n`
  const start = page.indexOf('\n\n**Formato**\n', page.indexOf('## I controlli')), end = page.indexOf('\n---\n', start) + 5
  if (start < 0 || end < 5) {
    yield { problem: { file: 'CATALOGO.md', text: 'non trovo più l’elenco dei controlli' } }
    return
  }
  const now = page.slice(start, end), fix = { from: start, to: end, text: wanted }
  if (now === wanted) return
  const [a, b] = [now, wanted].map((text) => text.split('\n').filter((line) => line.startsWith('- '))), gone = a.filter((line) => !b.includes(line)), missing = b.filter((line) => !a.includes(line))
  for (const line of gone) yield { problem: { file: 'CATALOGO.md', line: lineAt(page, page.indexOf(line, start)), text: `questo controllo non c’è: «${line.slice(2)}»` }, fix }
  for (const line of missing) yield { problem: { file: 'CATALOGO.md', line: lineAt(page, start) + 2, text: `nell’elenco manca il controllo «${line.slice(2)}»` }, fix }
  if (gone.length + missing.length === 0) yield { problem: { file: 'CATALOGO.md', line: lineAt(page, start) + 2, text: 'i controlli sono in un altro ordine, o in un altro gruppo' }, fix }
}

/** Gli `id` scritti in mezzo al testo devono esistere. */
function* namedIds(page: string, view: View): Generator<Difference> {
  const known = new Set([...FILE_NAMES.flatMap((file) => anyRows(view.files, file).map((row) => row.id)), ...kitsOf(view).keys()])
  for (const { 1: id, index } of page.matchAll(/`((?:dept|shape|role|node|structure|lot|kit)-[a-z0-9-]*[a-z0-9])(?::\d)?`/g)) {
    if (!known.has(id)) yield { problem: { file: 'CATALOGO.md', line: lineAt(page, index), text: `${id} non è in nessun file` } }
  }
}

/** Tutto ciò che nella pagina non è come nei file. */
export function differences(page: string, view: View, checks: readonly Check[]): Difference[] {
  return [
    ...tablesOf(view).flatMap((table) => [...inTable(page, table)]), ...sentencesOf(view, checks).flatMap((sentence) => [...inSentence(page, sentence)]),
    ...inChecks(page, checks), ...namedIds(page, view),
  ].sort((a, b) => (a.problem.line ?? 0) - (b.problem.line ?? 0))
}

/** La pagina con dentro ciò che viene dai file. Resta com'è dove una parte va scritta a mano. */
export function refreshed(page: string, found: readonly Difference[]): string {
  const fixes = new Map(found.flatMap(({ fix }) => (fix ? [[`${fix.from} ${fix.text}`, fix] as const] : [])))
  // dal fondo, così le posizioni di quelle prima non cambiano
  return [...fixes.values()].sort((a, b) => a.from - b.from).reduceRight((text, { from, to, text: right }) => text.slice(0, from) + right + text.slice(to), page)
}
