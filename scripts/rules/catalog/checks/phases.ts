// I controlli sulle fasi: che cosa si costruisce prima e che cosa dopo.
import { at, tally, type Check } from '../check'
import { list } from '../csv'
import { groupsOf } from '../reach'
import { need, type View } from '../view'

/** Prodotti e ruoli di ogni fase (docs/PIANO.md); nella 2 ci sono anche i quattro alcolici. */
const PLAN: readonly (readonly [phase: string, products: number, roles: number])[] = [['1', 20, 0], ['2', 84, 0], ['3', 50, 6], ['4', 90, 0], ['5', 0, 5]]
/** Le fasi che devono avere un numero simile di arredi. */
const ALIKE = ['2', '3', '4']
/** Il negozio di prova della guida (100). */
const TEST_SHOP: Readonly<Record<string, readonly string[]>> = {
  '001': ['spaghetti', 'rice', 'penne', 'flour', 'sugar'], '017': ['fresh-milk', 'yogurt', 'butter', 'cream', 'mozzarella'], '108': [],
}

/** In quale fase si costruisce una cosa aperta da un anello. Se non esiste, lo dice già il controllo dell'albero. */
function phaseOf(view: View, thing: string): number | undefined {
  const row = view.furniture.get(thing) ?? view.roles.get(thing) ?? view.products.get(thing) ?? view.supplies.get(thing) ?? view.structure.get(thing)
  return row && Number(row.fase)
}

export const phases: readonly Check[] = [{
  group: 'Fasi',
  says: 'Un nodo non arriva prima di quelli che chiede né prima della fase 3. Un anello non fa aspettare niente di ciò che apre: si può comprare dalla fase in cui la cosa è costruita, o dalla 3. I nodi che mancano per usarlo ci sono già in quella fase.',
  * find(view) {
    for (const [id, node] of view.nodes) {
      const phase = Number(node.fase)
      if (phase < 3) yield at('nodi', node, 'fase', `${phase}: l’albero comincia nella fase 3`)
      for (const before of list(node.richiede)) {
        const first = Number(need(view.nodes.get(before), `il nodo ${before}`).fase)
        if (first > phase) yield at('nodi', node, 'fase', `${phase}: ${id} chiede ${before}, che arriva nella ${first}`)
      }
    }
    for (const { node, number, opens, phase, needs } of view.rings()) {
      const here = view.data({ dati: node[`dati_${number}` as 'dati_1'] }).has('fase') ? `dati_${number}` : 'fase', wrong = (text: string) => at('nodi', node, here, `anello ${number} di «${node.nome_it}», fase ${phase}: ${text}`)
      if (phase < Number(node.fase)) yield wrong(`il suo nodo arriva nella ${node.fase}`)
      for (const thing of opens) {
        const built = phaseOf(view, thing)
        if (built === undefined) continue
        if (built > phase) yield wrong(`apre ${thing}, che si costruisce nella ${built}`)
        if (phase > Math.max(3, built)) yield wrong(`fa aspettare ${thing}, che c’è già nella ${built}`)
      }
      for (const group of groupsOf(needs)) {
        const first = Math.min(...group.map(([other, ring]) => need(view.ring(other, ring), `l’anello ${ring} di ${other}`).phase))
        if (first > phase) yield wrong(`per usarlo serve ${group.map(([other]) => other).join(' o ')}, che arriva nella ${first}`)
      }
    }
  },
}, {
  group: 'Fasi',
  says: 'Prodotti e ruoli di ogni fase sono quelli del piano, più i quattro alcolici nella 2. Le fasi 2, 3 e 4 hanno un numero simile di arredi: nessuna si allontana dalla media più del 15%.',
  * find(view) {
    const products = tally(view.basic.map((product) => product.fase)), roles = tally([...view.roles.values()].map((role) => role.fase)), furniture = tally([...view.furniture.values()].map((piece) => piece.fase))
    for (const [phase, wantedProducts, wantedRoles] of PLAN) {
      if ((products.get(phase) ?? 0) !== wantedProducts) yield { file: 'prodotti.csv', column: 'fase', text: `nella fase ${phase} ci sono ${products.get(phase) ?? 0} prodotti: nel piano sono ${wantedProducts}` }
      if ((roles.get(phase) ?? 0) !== wantedRoles) yield { file: 'ruoli.csv', column: 'fase', text: `nella fase ${phase} ci sono ${roles.get(phase) ?? 0} ruoli: nel piano sono ${wantedRoles}` }
    }
    const counts = ALIKE.map((phase) => furniture.get(phase) ?? 0), all = counts.reduce((a, b) => a + b, 0)
    // il 15% della media, senza numeri con la virgola: 3 × conto contro la somma dei tre
    for (const [i, count] of counts.entries()) if (100 * Math.abs(3 * count - all) > 15 * all) yield { file: 'arredi.csv', column: 'fase', text: `nella fase ${ALIKE[i]} ci sono ${count} arredi, la media delle tre è ${Math.round(all / 3)}: più del 15% di differenza` }
  },
}, {
  group: 'Fasi',
  says: 'Il negozio di prova della guida (100) si costruisce tutto nella fase 1: cassa 108, scaffale 001, frigo 017 e i suoi dieci prodotti, cinque da scaffale e cinque da frigo.',
  * find(view) {
    for (const [code, inside] of Object.entries(TEST_SHOP)) {
      if (view.piece(code).fase !== '1') yield at('arredi', view.piece(code), 'fase', `${view.piece(code).fase}: il ${code} serve al negozio di prova, nella fase 1`)
      for (const id of inside) {
        const product = view.product(id)
        if (product.fase !== '1') yield at('prodotti', product, 'fase', `${product.fase}: ${id} serve al negozio di prova, nella fase 1`)
        if (!view.shownOn(id).has(code)) yield at('prodotti', product, 'forma', `${id} non sta nel ${code}: nel negozio di prova sì`)
      }
    }
  },
}]
