// La tabella è quella di CO-123. Il codice non sta nei nomi: chi dà i numeri agli arredi sono le regole, e `rules:missing` la crederebbe costruita.
import assert from 'node:assert/strict'
import test from 'node:test'
import { FURNITURE } from '@/catalog'
import { furnitureName } from '@/text'

/** Il nome di un arredo dal suo codice in arredi.csv, con un numero. */
function called(code: string, number: number): string {
  const model = FURNITURE.find((furniture) => furniture.code === code)?.id ?? assert.fail(`nel catalogo non c'è il ${code}`)
  return `${furnitureName({ model, number }, 'it')} | ${furnitureName({ model, number }, 'en')}`
}

test('i nomi degli arredi: casse e carrelli ne hanno uno più corto, come nella tabella del capitolo 2', () => {
  for (const code of ['108', '109', '110', '111']) assert.equal(called(code, 1), 'Cassa 1 | Checkout 1')
  for (const code of ['112', '113']) assert.equal(called(code, 1), 'Cassa automatica 1 | Self-checkout 1')
  assert.equal(called('130', 1), 'Carrello 1 | Cart 1')
})

test('i nomi degli arredi: tutti gli altri hanno quello del catalogo, con il numero', () => {
  assert.equal(called('260', 1), 'Posto auto standard 1 | Standard parking space 1')
  assert.equal(called('016', 12), 'Frigorifero a una porta 12 | Single-door fridge 12')
  assert.equal(called('131', 3), 'Transpallet 3 | Pallet jack 3')
  for (const { id, name } of FURNITURE.filter(({ code }) => !['108', '109', '110', '111', '112', '113', '130'].includes(code))) {
    assert.equal(furnitureName({ model: id, number: 1_000 }, 'it'), `${name.it} 1000`)
  }
})

test('i nomi degli arredi: anche colonne, scale e ascensori hanno un numero', () => {
  const names = ['structure-column', 'structure-stairs', 'structure-elevator'].map((model) => furnitureName({ model, number: 1 }, 'it'))
  assert.deepEqual(names, ['Colonna 1', 'Scala fissa 1', 'Ascensore 1'])
})
