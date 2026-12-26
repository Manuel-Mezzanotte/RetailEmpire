// La porta del catalogo: le tre voci di esempio di docs/tecnica/formati.md, 8, l'ordine degli elenchi, chi cerca ciò che non c'è.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as catalog from '../../src/catalog'

test('CA-01: il frigo 017 nel gioco è come lo descrivono i formati', () => {
  assert.deepEqual(catalog.getFurniture('fridge-double-door'), {
    id: 'fridge-double-door', code: '017', name: { it: 'Frigorifero a due porte', en: 'Double-door fridge' },
    category: 'refrigeration', width: 2, depth: 1, height: 2000, stands: 'floor', customers: 'front', staff: 'front',
    keeps: 'cold', shelves: 10, space: 1000, appeal: 2, price: 125000, buildMinutes: 40,
    node: 'node-double-fridge', ring: 1, stationOf: null, needsStaff: false,
    paintable: ['frame', 'handles', 'panels', 'bands'], kit: 'kit-door-cooler', phase: 1, line: 18,
    data: { clearance: 300, swingDoors: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  })
})

test('CA-01: il latte fresco nel gioco è come lo descrivono i formati', () => {
  assert.deepEqual(catalog.getProduct('fresh-milk'), {
    id: 'fresh-milk', department: 'dept-chilled', name: { it: 'Latte fresco', en: 'Fresh milk' },
    label: { it: 'LATTE', en: 'MILK' }, shape: 'shape-bottle', color: 'blue', keeps: 'cold',
    size: 125, crate: 24, cost: 60, price: 160, demand: 'high', carried: 'hand',
    node: 'node-dairy', ring: 1, variant: false, stage: 2, phase: 1, line: 84,
    data: { similar: 'fresh-milk', measures: [76, 76, 255] },
  })
})

test('CA-39: un muro con finestra grande nel gioco è come lo descrivono i formati', () => {
  assert.deepEqual(catalog.getStructure('structure-wall-with-large-window'), {
    id: 'structure-wall-with-large-window', name: { it: 'Muro con finestra grande', en: 'Wall with large window' },
    paidBy: ['edge'], width: 2, depth: 0, price: 9000, node: 'start', ring: 1, phase: 1, line: 4, data: {},
  })
})

test('CA-42: le buste di carta nel gioco sono come le descrivono i formati, e non sono fra i prodotti', () => {
  assert.deepEqual(catalog.getGoods('paper-bags'), {
    id: 'paper-bags', department: null, name: { it: 'Buste di carta', en: 'Paper bags' }, label: { it: 'BUSTE DI CARTA', en: 'PAPER BAGS' },
    shape: 'shape-bag-bundle', color: 'beige', keeps: 'normal', size: 10, crate: 100, cost: 5, node: 'start', ring: 1, phase: 1, line: 2,
  })
  assert.deepEqual(catalog.SUPPLIES, [catalog.getGoods('paper-bags')])
  assert.throws(() => catalog.getProduct('paper-bags'), /«paper-bags» non è l'id di un prodotto/)
  // chi ordina, porta o posa un collo chiede tutti e due allo stesso modo
  assert.equal(catalog.getGoods('fresh-milk'), catalog.getProduct('fresh-milk'))
})

test('CA-06: le parole della colonna dati arrivano nel gioco con il loro nome', () => {
  assert.deepEqual(catalog.getFurniture('cart-row').data, { carts: 8, medium: { width: 6, carts: 20, price: 120000 } })
  assert.deepEqual(catalog.getFurniture('drinks-cooler').ring, 2)
  assert.deepEqual(catalog.getStructure('structure-elevator').data, { pricePerFloor: 2000000 })
  const upper = catalog.getTreeNode('node-double-fridge').rings
  assert.deepEqual(upper, [{
    cost: 1, phase: 3, opens: ['fridge-double-door', 'checkout-mini-fridge'],
    needs: [[{ node: 'node-dairy', ring: 1 }, { node: 'node-drinks', ring: 1 }]],
  }])
})

test('gli elenchi sono in ordine di id, e nessuno manca', () => {
  const lists = {
    FURNITURE: 266, PRODUCTS: 289, SUPPLIES: 1, SHAPES: 79, DEPARTMENTS: 24, STRUCTURE: 34, TREE_NODES: 152, ROLES: 11,
  } as const
  for (const [name, count] of Object.entries(lists)) {
    const ids = catalog[name as keyof typeof lists].map((entry) => entry.id)
    assert.equal(ids.length, count, name)
    assert.deepEqual(ids, [...ids].sort(), name)
  }
})

test('SC-77: un elenco da mostrare si legge nell’ordine in cui è scritto nel suo CSV', () => {
  const pantry = catalog.PRODUCTS.filter(({ department, variant }) => department === 'dept-pantry' && !variant), written = catalog.asWritten(pantry)
  assert.deepEqual(written.slice(0, 4).map(({ name }) => name.it), ['Spaghetti', 'Penne', 'Riso', 'Farina'])
  assert.notDeepEqual(written, pantry)
  assert.deepEqual(catalog.asWritten(catalog.DEPARTMENTS).slice(0, 5).map(({ name }) => name.it), ['Dispensa', 'Conserve e salse', 'Colazione', 'Snack e dolci', 'Bevande'])
})

test('CA-03: il nome di una voce si ha dal suo id, in tutte e due le lingue', () => {
  assert.deepEqual(catalog.nameOf('fresh-milk'), { it: 'Latte fresco', en: 'Fresh milk' })
  assert.deepEqual(catalog.nameOf('wall-shelf-small'), { it: 'Scaffale a parete piccolo', en: 'Small wall shelf' })
  assert.deepEqual(catalog.nameOf('structure-wall'), { it: 'Muro', en: 'Wall' })
  assert.deepEqual(catalog.nameOf('shape-box'), { it: 'Scatola', en: 'Box' })
  assert.deepEqual(catalog.nameOf('dept-pantry'), { it: 'Dispensa', en: 'Pantry' })
  assert.deepEqual(catalog.nameOf('paper-bags'), { it: 'Buste di carta', en: 'Paper bags' })
})

test('chi chiede una voce che non c’è si ferma, e legge quale', () => {
  assert.throws(() => catalog.getFurniture('fridge-tripel-door'), /catalogo: «fridge-tripel-door» non è l'id di un arredo/)
  assert.throws(() => catalog.getFurniture('fresh-milk'), /non è l'id di un arredo/)
  assert.throws(() => catalog.getProduct('017'), /non è l'id di un prodotto/)
  assert.throws(() => catalog.getGoods('wall-shelf-small'), /non è l'id di un prodotto, o di un materiale/)
  assert.throws(() => catalog.nameOf('toString'), /non è l'id di una voce/)
})
