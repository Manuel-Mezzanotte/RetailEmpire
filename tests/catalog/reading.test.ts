// Dai CSV al gioco: le colonne che si leggono in un modo tutto loro. I valori sono copiati a mano da docs/catalogo/.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getShape, getStructure, getTreeNode } from '../../src/catalog'
import { explain, inspect } from '../../scripts/rules/catalog/inspect'
import { fingerprintOf } from '../../scripts/rules/catalog/write'
import { changed, REAL, set, type Change } from './broken'

test('nodi.csv: un anello può arrivare dopo il suo nodo (fase=5), altrimenti ha la fase del nodo', () => {
  assert.equal(getTreeNode('node-jeans').phase, 4)
  assert.deepEqual(getTreeNode('node-jeans').rings.map(({ phase }) => phase), [4, 5, 5])
  assert.deepEqual(getTreeNode('node-dairy').rings.map(({ phase }) => phase), [3, 5, 5])
})

test('forme.csv: larga, profonda e alta restano in quest’ordine, e diventano millimetri', () => {
  assert.deepEqual(getShape('shape-box').measures, [200, 60, 280])
  assert.deepEqual(getShape('shape-small-box').measures, [100, 60, 140])
})

test('struttura.csv: un’insegna non ha una larghezza, e non è larga zero (AS-45)', () => {
  for (const id of ['structure-store-sign', 'structure-store-sign-medium', 'structure-store-sign-large']) assert.deepEqual([getStructure(id).width, getStructure(id).depth], [null, null], id)
})

test('l’impronta del catalogo cambia se cambia anche un prezzo solo, e torna quella di prima', () => {
  const printOf = (...changes: Change[]): string => { const { files, paint, documents } = changed(...changes); return fingerprintOf(inspect(files, paint, documents).catalog) }
  assert.match(printOf(), /^[0-9a-f]{8}$/)
  assert.equal(printOf(), fingerprintOf(inspect(REAL.files, REAL.paint, REAL.documents).catalog))
  assert.notEqual(printOf(set('prodotti', 'sugar', { prezzo: '1.60' })), printOf())
})

// Excel e Numbers salvano così, se non si sta attenti: chi apre il file deve leggere che cosa fare, non un errore di JavaScript.
test('TECNICA 4: un CSV salvato con un foglio di calcolo dice quale file, quale riga e che cosa non va, una volta sola', () => {
  const quoted = (text: string): string => text.split('\n').map((line) => line && line.split(';').map((cell) => `"${cell}"`).join(';')).join('\n')
  const ways: readonly (readonly [spoil: (text: string) => string, ...says: string[]])[] = [
    [(text) => `\uFEFF${text}`, 'riga 1: il file comincia con la firma UTF-8: va salvato in UTF-8 semplice, senza'],
    [(text) => text.replaceAll(';', ','), 'riga 1: le celle sono separate da una virgola: ci vuole il punto e virgola'],
    [(text) => text.replaceAll(';', '\t'), 'riga 1: le celle sono separate da una tabulazione: ci vuole il punto e virgola'],
    [quoted, 'riga 1: le celle sono fra virgolette: vanno tolte'],
    [(text) => text.replaceAll('\n', '\r\n'), 'riga 1: gli a capo non sono quelli di Mac e Linux'],
    // scritto nella codifica di Windows e letto in UTF-8: la prima lettera accentata è nella nota degli spaghetti
    [(text) => text.replace(/\P{ASCII}/gu, '\uFFFD'), 'riga 2: c’è una lettera che non si legge: il file va salvato in UTF-8'],
    [(text) => `\uFEFF${quoted(text).replaceAll(';', ',').replaceAll('\n', '\r\n')}`,
      'riga 1: il file comincia con la firma UTF-8: va salvato in UTF-8 semplice, senza', 'riga 1: gli a capo non sono quelli di Mac e Linux',
      'riga 1: le celle sono separate da una virgola: ci vuole il punto e virgola', 'riga 1: le celle sono fra virgolette: vanno tolte'],
  ]
  for (const [spoil, ...says] of ways) {
    const { files, paint, documents } = changed((texts) => { texts.files.prodotti = spoil(texts.files.prodotti) }), report = inspect(files, paint, documents)
    assert.equal(report.complete, false)
    assert.deepEqual(explain(report).split('\n').filter((line) => line.startsWith('- ')), says.map((one) => `- prodotti.csv, ${one}`))
  }
})
