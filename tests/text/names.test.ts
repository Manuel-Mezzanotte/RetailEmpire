// Come si chiamano le cose. La tabella è quella di CO-123: il codice non sta nei nomi delle prove, perché chi dà i numeri agli arredi sono le regole, e `rules:missing` la crederebbe costruita.
import assert from 'node:assert/strict'
import test from 'node:test'
import { BUILT_PHASE, FURNITURE, nameOf, PRODUCTS } from '@/catalog'
import { endingOf, finance, furnitureName, sayCard, sayNotice } from '@/text'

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

test('SC-182: di ogni prodotto della fase la parola che ne parla si accorda con il suo nome', () => {
  const said = PRODUCTS.filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => {
    const { first } = sayNotice({ code: 'product.missing', about: id, data: { then: 'order' } }, 'it')
    assert.equal(sayCard({ code: 'product.missing', product: id }, 'it'), `${first}.`, 'la scheda e l’avviso dicono la stessa cosa')
    return `${first} | ${nameOf(id).it} · ${finance.it.account.words.price[endingOf(id)]}`
  })
  const expected = [
    ['Aceto', 'finito', 'caro'], ['Budino', 'finito', 'caro'], ['Burro', 'finito', 'caro'], ['Couscous', 'finito', 'caro'], ['Farina', 'finita', 'cara'],
    ['Latte fresco', 'finito', 'caro'], ['Latte senza lattosio', 'finito', 'caro'], ['Mozzarella', 'finita', 'cara'], ['Olio d’oliva', 'finito', 'caro'], ['Panna', 'finita', 'cara'],
    ['Pasta fresca', 'finita', 'cara'], ['Penne', 'finite', 'care'], ['Polenta', 'finita', 'cara'], ['Ricotta', 'finita', 'cara'], ['Riso', 'finito', 'caro'],
    ['Sale', 'finito', 'caro'], ['Spaghetti', 'finiti', 'cari'], ['Uova', 'finite', 'care'], ['Yogurt', 'finito', 'caro'], ['Zucchero', 'finito', 'caro'],
  ]
  assert.deepEqual(said.sort(), expected.map(([name, out, dear]) => `${name}: ${out} in sala | ${name} · Troppo ${dear}`))
})
