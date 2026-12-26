// I controlli sull'albero di sviluppo.
import { at, difference, RULE, sameSet, SAYS_WHERE, sum, tally, type Check } from '../check'
import { list, type Row } from '../csv'
import type { Problem } from '../problems'
import { combinations, groupsOf, usable, type Choice } from '../reach'
import { RINGS } from '../transform'
import { need, ringKey, together, wantedOf, type Ring, type View } from '../view'

type Node = Row<'nodi'>
const total = (costs: string): number => sum(costs.split('+').map(Number))
/** Dove dire una cosa di un anello: `apre_2`, `testo_2`. */
const inRing = ({ node, number }: Ring, column: 'apre' | 'dati' | 'testo', text: string): Problem => at('nodi', node, `${column}_${number}`, `anello ${number} di «${node.nome_it}»: ${text}`)
const written = (choices: readonly Choice[]): string => choices.map(([node, ring]) => (ring === 1 ? node : `${node}:${ring}`)).join(', ')

/** I nodi della guida, con il loro ramo: sei hanno un nome nostro (decisioni 35, 52, 55 e 56), quattro non ci sono. */
const OUR_NAMES: Readonly<Record<string, string>> = {
  'LOGISTICA, Scaffale medio': 'Scaffale medio da deposito', 'LOGISTICA, Scaffale alto': 'Scaffale alto da deposito', 'LOGISTICA, Ritiro ingombranti': 'Carrello per ingombranti',
  'COSTRUZIONE, Vetrate': 'Vetrine', 'ABBIGLIAMENTO, Camerino': 'Manichini', 'ATTRATTIVA, Area di attesa': 'Angolo clienti',
}
const REMOVED = ['LOGISTICA, Area ritiri', 'PERSONALE, Addetto ingombranti', 'ABBIGLIAMENTO, Camerini multipli', 'SICUREZZA, Vetrina protetta']
/** Undici costano un punto in più, così ogni ramo costa quanto nella guida: prima e dopo. */
const DEARER: Readonly<Record<string, readonly [guide: string, game: string]>> = {
  'LOGISTICA, Deposito avanzato': ['1', '2'], 'PERSONALE, Addetto acquisti': ['2', '3'], 'ABBIGLIAMENTO, Giacche': ['3', '4'], 'ABBIGLIAMENTO, Borse': ['3', '4'],
  'ABBIGLIAMENTO, Camerino': ['2', '3'], 'SICUREZZA, Sorveglianza': ['2', '3'], 'SICUREZZA, Capo sicurezza': ['3', '4'], 'SICUREZZA, Telecamera fissa': ['1', '2'],
  'SICUREZZA, Etichette': ['1', '2'], 'SICUREZZA, Varco semplice': ['1', '2'], 'SICUREZZA, Varco doppio': ['2', '3'],
}
/** Fra righe diverse, i soli cinque casi della guida (85-88). */
const ACROSS: Readonly<Record<string, readonly string[]>> = {
  'node-fish': ['node-dairy'], 'node-director': ['node-break-coverage'], 'node-automatic-order': ['node-purchasing-clerk'], 'node-floor-monitoring': ['node-second-floor'],
  'node-full-delegation': ['node-director', 'node-automatic-order', 'node-line-management'],
}
const STRATEGIES = [
  'node-dairy node-meat node-fish node-single-fridge', 'node-single-fridge node-dairy:2', 'node-cashier node-warehouse-worker node-storage-rack node-restocking-cart',
]
/** L'unico anello che non cita una regola e non apre niente: la musica dice da sola che cosa fa. */
const NEEDS_NO_RULE = 'node-music'

/** I gradini della delega (cap. 7) e i nodi che servono. */
const STEPS: Readonly<Record<string, string>> = {
  'Cassa': 'node-cashier', 'Scarico': 'node-warehouse-worker', 'Pulizie': 'node-cleaning', 'Guardia': 'node-guard', 'Scaffali': 'node-stocker node-restocking-cart',
  'Casse automatiche': 'node-self-checkouts', 'Reparto': 'node-department-manager', 'Sicurezza': 'node-head-of-security', 'Acquisti': 'node-purchasing-clerk node-order-proposal',
  'Acquisti, da solo': 'node-automatic-order', 'Turni': 'node-staff-manager node-shift-proposal', 'Assunzioni': 'node-director', 'Turni, da solo': 'node-director',
  'Ordini grandi': 'node-director:2 node-automatic-order', 'Assunzioni, da solo': 'node-director:3', 'Prezzi': 'node-director:4', 'Il vice': 'node-director:5',
  'Casse, scorte, pause, acquisti, imprevisti': 'node-full-delegation node-full-delegation:2 node-full-delegation:3 node-full-delegation:4 node-full-delegation:5',
}
/** Con il direttore ci vuole anche chi prepara i turni. */
const WITH_DIRECTOR: Choice = ['node-staff-manager', 1]

/** Quanti punti danno in tutto i premi dei livelli fino a `last` (guida 81). */
const rewards = (last: number): number => sum(Array.from({ length: last - 1 }, (_, i) => i + 2).map((level) => (level % 25 === 0 ? 5 : level % 10 === 0 ? 3 : level % 5 === 0 ? 2 : 1)))

/** Le cose nominate nella frase di un anello, dopo «Arredi:», «Ruolo:» e «Prodotti:». Un nome che non c'è resta scritto com'è. */
function named(view: View, { text, opens }: Ring): Set<string> {
  const kinds = {
    A: new Map([...view.furniture].map(([code, piece]) => [piece.nome_it.toLowerCase(), code])), P: new Map([...view.products].map(([id, product]) => [product.nome_it.toLowerCase(), id])),
    R: new Map([...view.roles].map(([id, role]) => [role.nome_it.toLowerCase(), id])),
  }
  const found = new Set<string>(), ofDepartment = (id: string, name: string): boolean => view.departments.get(view.products.get(id)?.reparto ?? '')?.nome_it === name
  for (const [, title, things] of text.matchAll(/(Arred[oi]|Ruolo|Prodotti|Prodotti nuovi): (.*?)\.(?= |$)/g)) {
    // «tutti i 10 di «Latticini»»: devono essere proprio tutti i prodotti di base del reparto
    const all = /tutti i (\d+) di «(.+?)»(?:, )?/g
    for (const [, count, name] of things.matchAll(all)) {
      const inside = opens.filter((id) => ofDepartment(id, name))
      if (inside.length === Number(count) && inside.length === view.basic.filter(({ id }) => ofDepartment(id, name)).length) for (const id of inside) found.add(id)
      else found.add(`tutti i ${count} di «${name}»`)
    }
    for (const name of things.replace(all, '').split(', ').filter(Boolean)) found.add(kinds[title[0] as 'A' | 'P' | 'R'].get(name.toLowerCase()) ?? `«${name}»`)
  }
  return found
}

export const tree: readonly Check[] = [{
  group: 'Albero',
  says: '13 rami da tre righe di quattro nodi: 152 nodi con nomi, ordine e costi della guida (84-88). Quattro righe ne hanno tre, una a testa in «Abbigliamento», «Logistica», «Personale» e «Sicurezza». Sei nodi hanno un nome nostro e undici costano un punto in più, così ogni ramo costa quanto nella guida.',
  * compare(view) {
    const guide = view.guide().tree, all = [...view.nodes.values()], place = (branch: string, row: string | number, number: string | number): string => `${branch}, riga ${row}, posto ${number}`
    const byPlace = new Map<string, Node>()
    for (const node of all) {
      const here = place(node.ramo.toUpperCase(), node.riga, node.posto), before = byPlace.get(here)
      if (before) yield at('nodi', node, 'posto', `${here} è già di «${before.nome_it}»`)
      byPlace.set(here, node)
    }
    if (guide.length !== 156) yield { file: 'guida.txt', text: `leggo ${guide.length} nodi invece di 156` }
    if (all.length !== 152) yield { file: 'nodi.csv', text: `${all.length} nodi invece di 152` }
    const sizes = tally(tally(all.map((node) => node.ramo)).values())
    if (sizes.get(12) !== 9 || sizes.get(11) !== 4) yield { file: 'nodi.csv', column: 'ramo', text: 'nove rami hanno dodici nodi, quattro ne hanno undici' }
    for (const branch of new Set(guide.map((node) => node.branch))) {
      const wanted = sum(guide.filter((node) => node.branch === branch).map((node) => total(node.costs))), found = sum(all.filter((node) => node.ramo.toUpperCase() === branch).map((node) => total(node.costi)))
      if (found !== wanted) yield { file: 'nodi.csv', column: 'costi', text: `il ramo ${branch} costa ${found} punti: nella guida sono ${wanted}` }
    }
    const inRow = new Map<string, number>()
    for (const { branch, row, name, costs } of guide) {
      const key = `${branch}, ${name}`, dearer = DEARER[key]
      if (REMOVED.includes(key)) continue
      const number = (inRow.get(`${branch}, riga ${row}`) ?? 0) + 1, here = place(branch, row, number), node = byPlace.get(here), wanted = OUR_NAMES[key] ?? name
      inRow.set(`${branch}, riga ${row}`, number)
      if (dearer && dearer[0] !== costs) yield { file: 'guida.txt', text: `«${name}» costa ${costs}: aspettavo ${dearer[0]}` }
      if (!node) yield { file: 'nodi.csv', text: `manca «${wanted}», ${here}` }
      else {
        if (node.nome_it !== wanted) yield at('nodi', node, 'nome_it', `«${node.nome_it}»: ${here} è «${wanted}»`)
        if (node.costi !== (dearer?.[1] ?? costs)) yield at('nodi', node, 'costi', `${node.costi}: «${wanted}» costa ${dearer?.[1] ?? costs}`)
      }
    }
  },
}, {
  group: 'Albero',
  says: 'I costi di tutti gli anelli sommano 419 punti, quanti ne danno i premi dei 300 livelli (81).',
  * find(view) {
    const spent = sum([...view.nodes.values()].map((node) => total(node.costi)))
    if (spent !== 419 || rewards(300) !== spent) yield { file: 'nodi.csv', column: 'costi', text: `tutti gli anelli costano ${spent} punti, i premi dei livelli ne danno ${rewards(300)}` }
    if (rewards(100) !== 139 || rewards(200) !== 279) yield { text: `i premi fino al livello 100 e al 200 sono ${rewards(100)} e ${rewards(200)}: nella guida 139 e 279` }
  },
}, {
  group: 'Albero',
  says: 'Ogni nodo chiede quello alla sua sinistra, e fra righe diverse solo i cinque casi della guida (85-88).',
  * find(view) {
    const byPlace = new Map([...view.nodes.values()].map((node) => [`${node.ramo} ${node.riga} ${node.posto}`, node.id]))
    for (const [id, node] of view.nodes) {
      const left = node.posto === '1' ? [] : [need(byPlace.get(`${node.ramo} ${node.riga} ${Number(node.posto) - 1}`), `il nodo prima di ${id}`)], wanted = [...left, ...(ACROSS[id] ?? [])]
      if (!sameSet(list(node.richiede), wanted)) yield at('nodi', node, 'richiede', `«${node.richiede}»: ${id} deve chiedere ${wanted.join(', ') || 'niente'}`)
    }
  },
}, {
  group: 'Albero',
  says: 'Nessun requisito gira in tondo: partendo da niente si possono comprare tutti i 152 nodi.',
  * find(view) {
    const bought = new Set<string>()
    for (let more = true; more;) {
      const next = [...view.nodes.values()].filter((node) => !bought.has(node.id) && list(node.richiede).every((before) => bought.has(before)))
      for (const { id } of next) bought.add(id)
      more = next.length > 0
    }
    for (const [id, node] of view.nodes) if (!bought.has(id)) yield at('nodi', node, 'richiede', `«${node.richiede}»: ${id} non si può comprare mai`)
  },
}, {
  group: 'Albero',
  says: 'Ogni nodo descrive tanti anelli quanti sono i suoi costi. Ogni arredo, prodotto, materiale, ruolo, struttura e terreno è aperto da un anello solo oppure c’è dalla partenza, e i file si indicano a vicenda.',
  * find(view) {
    for (const [id, node] of view.nodes) {
      const count = view.costs(node).length
      if (![1, 3, 5].includes(count)) yield at('nodi', node, 'costi', `«${node.costi}»: ${id} ha ${count} anelli, possono essere 1, 3 o 5`)
      for (const ring of RINGS) {
        if (ring <= count && node[`testo_${ring}`] === '') yield at('nodi', node, `testo_${ring}`, `manca: ${id} ha ${count} anelli`)
        if (ring > count) for (const column of [`apre_${ring}`, `dati_${ring}`, `testo_${ring}`] as const) if (node[column] !== '') yield at('nodi', node, column, `«${node[column]}»: ${id} ha solo ${count} anelli`)
      }
    }
    const exists = (thing: string): boolean => [view.furniture, view.products, view.supplies, view.roles, view.structure].some((map) => map.has(thing))
    for (const [thing, openers] of view.openedBy()) {
      if (!exists(thing)) yield inRing(openers[0], 'apre', `${thing} non esiste`)
      for (const again of openers.slice(1)) yield inRing(again, 'apre', `${thing} lo apre già l’${ringKey(openers[0].node.id, openers[0].number).replace(/^(.*), (anello \d)$/, '$2 di $1')}`)
    }
    const things: [Problem, thing: string, node: string, ring: number][] = [
      ...[...view.furniture].map(([code, row]): [Problem, string, string, number] => [at('arredi', row, 'nodo', ''), code, row.nodo, view.ringOf(row)]),
      ...[...view.roles].map(([id, row]): [Problem, string, string, number] => [at('ruoli', row, 'nodo', ''), id, row.nodo, 1]),
      ...[...view.products].map(([id, row]): [Problem, string, string, number] => [at('prodotti', row, 'nodo', ''), id, row.nodo, Number(row.anello)]),
      ...[...view.supplies].map(([id, row]): [Problem, string, string, number] => [at('materiali', row, 'nodo', ''), id, row.nodo, Number(row.anello)]),
      ...[...view.structure].map(([id, row]): [Problem, string, string, number] => [at('struttura', row, 'nodo', ''), id, row.nodo, Number(row.anello)]),
    ]
    for (const [where, thing, node, ring] of things) {
      const openers = (view.openedBy().get(thing) ?? []).map((opener) => ringKey(opener.node.id, opener.number)), wanted = node === 'partenza' ? [] : [ringKey(node, ring)]
      if (openers.join('; ') !== wanted.join('; ')) yield { ...where, text: `${thing} dice «${wanted[0] ?? 'partenza'}», in nodi.csv lo apre ${openers.join(' e ') || 'nessuno'}` }
    }
    for (const department of view.departments.values()) {
      const nodes = new Set([...view.products.values()].filter((product) => product.reparto === department.id).map((product) => product.nodo))
      if (!sameSet(list(department.nodi), nodes)) yield at('reparti', department, 'nodi', `«${department.nodi}»: i suoi prodotti li aprono ${[...nodes].join(', ') || 'nessun nodo'}`)
    }
    if (view.structure.size !== 34) yield { file: 'struttura.csv', text: `${view.structure.size} voci invece di 34` }
  },
}, {
  group: 'Albero',
  says: 'Nessun anello è vuoto: ognuno dà almeno un prodotto, un ruolo, una struttura, una regola nuova o un arredo che serve a qualcosa. Chi dà solo una regola la racconta, e dice dove è scritta.',
  * find(view) {
    for (const ring of view.rings()) {
      if (ring.opens.length === 0 && !RULE.test(ring.text) && ring.node.id !== NEEDS_NO_RULE) yield inRing(ring, 'testo', 'non apre niente e non cita nessuna regola')
      const scenery = ring.opens.every((code) => view.furniture.has(code) && view.data(view.piece(code)).has('scena'))
      if (ring.opens.length > 0 && scenery && !SAYS_WHERE.test(ring.text)) yield inRing(ring, 'testo', 'apre solo arredi di scena, e non cita nessuna regola')
    }
  },
}, {
  group: 'Albero',
  says: 'La frase di ogni anello nomina proprio gli arredi, i ruoli, i prodotti, la struttura e i terreni che apre: né uno di più, né uno di meno. Se cita un altro nodo o un reparto, quel nome esiste.',
  * find(view) {
    const names = new Set([...view.nodes.values(), ...view.departments.values()].map((row) => row.nome_it))
    for (const ring of view.rings()) {
      const { text, opens } = ring
      for (const [, name] of text.matchAll(/«(.+?)»/g)) if (!names.has(name)) yield inRing(ring, 'testo', `«${name}» non è un nodo né un reparto`)
      const { onlyA, onlyB } = difference(named(view, ring), opens.filter((thing) => [view.furniture, view.products, view.roles].some((map) => map.has(thing))))
      if (onlyA.length) yield inRing(ring, 'testo', `nomina ${onlyA.join(', ')}, che non apre`)
      if (onlyB.length) yield inRing(ring, 'testo', `non nomina ${onlyB.join(', ')}, che apre`)

      const structure = opens.filter((thing) => thing.startsWith('structure-')).map((id) => need(view.structure.get(id), id).nome_it.toLowerCase()), said = /(Struttur[ae]): (.*?)\./.exec(text)
      if ((said?.[2] ?? '') !== structure.join(', ')) yield inRing(ring, 'testo', `della struttura nomina «${said?.[2] ?? ''}», ma apre «${structure.join(', ')}»`)
      if (said && (said[1] === 'Strutture') !== structure.length > 1) yield inRing(ring, 'testo', `«${said[1]}:», ma ne apre ${structure.length}`)
      for (const id of opens.filter((thing) => thing.startsWith('lot-'))) if (!text.includes(`${need(view.structure.get(id), id).nome_it}.`)) yield inRing(ring, 'testo', `non nomina ${id}, che apre`)
    }
  },
}, {
  group: 'Albero',
  says: 'Un anello che da solo non basta dice quali altri nodi mancano, e chi non lo dice basta davvero. I nodi indicati bastano sempre, qualunque sia la scelta fra le alternative; nessuno è di troppo; nessuna alternativa è dimenticata; la prima è quella che costa meno punti.',
  * find(view) {
    for (const ring of view.rings()) {
      const { node: { id }, number } = ring, groups = groupsOf(ring.needs), own: Choice = [id, number], included = view.withRequired(new Map([own]))
      const wrong = groups.flat().filter(([node, last]) => !view.ring(node, last) || included.has(node))
      if (wrong.length) {
        yield inRing(ring, 'dati', `«serve=${ring.needs}»: ${written(wrong)} non esiste, o serve già prima`)
        continue
      }
      for (const way of combinations(groups)) if (!usable(view, id, number, together(way))) yield inRing(ring, 'dati', way.length ? `con ${written(way)} non si usa ancora tutto` : 'da solo non basta: manca «serve=»')
      for (const [k, group] of groups.entries()) {
        const others = groups.filter((_, i) => i !== k).map(([first]) => first)
        if (usable(view, id, number, together(others))) yield inRing(ring, 'dati', `${written(group)} è di troppo`)
        const points = group.map((choice) => view.points(together([own], others, [choice])))
        if (points.some((cost, i) => i > 0 && cost < points[i - 1])) yield inRing(ring, 'dati', `${written(group)} costano ${points.join(', ')} punti: va per primo chi ne costa meno`)
        for (const [other, node] of view.nodes) {
          const full: Choice = [other, view.costs(node).length], has = view.withRequired(new Map([full]))
          if (other === id || has.has(id) || group.some(([one, last]) => (has.get(one) ?? 0) >= last)) continue
          if (usable(view, id, number, together(others, [full]))) yield inRing(ring, 'dati', `«serve=${ring.needs}»: basterebbe anche ${other}`)
        }
      }
    }
  },
}, {
  group: 'Albero',
  says: 'Le tre strategie da quattro punti della guida (89) costano quattro punti.',
  * find(view) {
    for (const strategy of STRATEGIES) {
      const points = view.points(together(strategy.split(' ').map(wantedOf)))
      if (points !== 4) yield { file: 'nodi.csv', column: 'costi', text: `${strategy.replaceAll(' ', ', ')}: ${points} punti invece di 4` }
    }
  },
}, {
  group: 'Albero',
  says: 'I gradini della delega sono quelli delle due tabelle del cap. 7, con gli stessi nodi e gli stessi punti.',
  * compare(view) {
    const rows = ['Chi lavora', 'Chi decide'].flatMap((title) => view.chapterTable(7, title)), { onlyA, onlyB } = difference(rows.map(([step]) => step), Object.keys(STEPS))
    if (onlyA.length || onlyB.length) yield { file: '7-sviluppo.md', text: `i gradini della delega sono cambiati: ${[...onlyA.map((step) => `«${step}» è nuovo`), ...onlyB.map((step) => `«${step}» non c’è più`)].join(', ')}` }
    for (const [step, , nodes, points] of rows) {
      if (!Object.hasOwn(STEPS, step)) continue
      const wanted = STEPS[step].split(' ').map(wantedOf), director = wanted.some(([node]) => ['node-director', 'node-full-delegation'].includes(node)), also = director ? [WITH_DIRECTOR] : []
      const names = nodes.replace(', un anello ciascuno', '').split(', ').map((name) => name.replace(/ [IV]+$/, ''))
      if (!sameSet(names, wanted.map(([node]) => need(view.nodes.get(node), `il nodo ${node}`).nome_it))) yield { file: '7-sviluppo.md', text: `«${step}» dice «${nodes}»: in nodi.csv sono ${written(wanted)}` }
      const said = (points.match(/\d+/g) ?? []).map(Number), counted = said.length > 1 ? wanted.map((choice) => view.points(together([choice], also))) : [view.points(together(wanted, also))]
      if (said.join() !== counted.join()) yield { file: 'nodi.csv', column: 'costi', text: `«${step}» costa ${counted.join(', ')} punti: nel cap. 7 sono ${said.join(', ')}` }
    }
  },
}]
