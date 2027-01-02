// SV-21: ciò che si vende c'è già tutto, disegnato. Lo dice `isBuilt`, in src/catalog/built.ts: chi ci aggiunge un reparto o un arredo prima
// che arrivino il suo modello e la sua confezione si ferma qui, e nessuno compra un blocco grigio.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { FURNITURE, PRODUCTS, SUPPLIES, getShape, isBuilt } from '@/catalog'
import { ROOT } from '../../scripts/models/catalog'
import { openFolder } from '../../scripts/models/folder'
import { crateFor, shapeKey } from '../../src/world/goods'

test('SV-21: ogni arredo e ogni prodotto che si vende ha il suo modello, e ogni confezione il suo disegno', () => {
  const { models, packs } = openFolder(path.join(ROOT, 'public/models')), furniture = FURNITURE.filter(isBuilt), goods = [...PRODUCTS, ...SUPPLIES].filter(isBuilt)
  assert.ok(furniture.length >= 28 && goods.length >= 65, `${furniture.length} arredi e ${goods.length} prodotti`)
  assert.deepEqual(furniture.filter(({ code }) => !models.has(`furniture/${code}`)).map(({ id }) => id), [], 'arredi senza il modello')
  assert.deepEqual(goods.filter(({ id }) => !models.has(shapeKey(id)) || !models.has(`shapes/${crateFor(id)}`)).map(({ id }) => id), [], 'prodotti senza la forma')
  // sulle buste vuote e su ciò che si vende sfuso non c'è scritto niente (AS-36)
  const printed = goods.filter(({ department, shape }) => department !== null && getShape(shape).group === 'pack')
  assert.deepEqual(printed.filter(({ id }) => !Object.hasOwn(packs?.sheets.packs ?? {}, id)).map(({ id }) => id), [], 'confezioni senza il disegno')
})
