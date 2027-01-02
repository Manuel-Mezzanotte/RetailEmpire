import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { pick, roll, STREAM, textId } from '@/shared/dice'

// I numeri di queste prove non vengono dal codice: li ha calcolati un'altra scrittura della stessa funzione (MurmurHash3, 32 bit),
// provata prima sui valori conosciuti di quella originale. Se uno cambia, cambiano tutte le partite già cominciate.

test('regole, 4: gli stessi numeri danno sempre lo stesso tiro', () => {
  assert.equal(roll(0, STREAM.minute), 4_190_934_808)
  assert.equal(roll(1, STREAM.minute, 0, 1), 2_509_631_130)
  assert.equal(roll(7311, STREAM.needed, 12, 5, textId('fresh-milk')), 3_492_964_456)
  assert.equal(roll(123_456_789, STREAM.fromShelves, -1, 2, 3), 3_090_528_370)
  assert.equal(roll(4_294_967_295, STREAM.maxPrice, 129, 365), 496_344_131)
})

test('regole, 4: da un id del catalogo esce sempre lo stesso numero', () => {
  assert.equal(textId('fresh-milk'), 1_640_260_967)
  assert.equal(textId('spaghetti'), 1_826_992_273)
  assert.equal(textId(''), 0)
})

test('regole, 4: pick dà un intero da 0 a n−1, e li dà tutti più o meno alla pari', () => {
  const seen = new Map<number, number>()
  for (let day = 0; day < 60_000; day++) {
    const out = pick(6, 42, STREAM.minute, day)
    seen.set(out, (seen.get(out) ?? 0) + 1)
  }
  assert.deepEqual([...seen.keys()].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5])
  for (const [out, times] of seen) assert.ok(times > 9_500 && times < 10_500, `${out} è uscito ${times} volte, doveva uscire circa 10 000`)
})

test('regole, 4: ogni flusso ha il suo numero, e nessuno si ripete', () => {
  const numbers = Object.values(STREAM)
  assert.equal(new Set(numbers).size, numbers.length)
  // riscritti a mano: un numero cambiato cambierebbe la sorte di ogni partita
  assert.deepEqual(STREAM, {
    clothes: 0, name: 1, look: 2, patience: 3, leavesAll: 4, takesSimilar: 5, buysOnImpulse: 6, wantsToCome: 10, minute: 11, people: 13, threshold: 14,
    firstHalfHour: 15, items: 20, bigShop: 21, budget: 22, comesAnyway: 23, needed: 24, listOrder: 25, fromShelves: 26, units: 27, matters: 28, maxPrice: 29,
  })
})

test('regole, 4: ogni flusso usato è nella tabella del documento', () => {
  const doc = readFileSync(path.resolve(import.meta.dirname, '../../docs/tecnica/regole.md'), 'utf8')
  const start = doc.indexOf('| Che cosa si tira | Flussi |')
  assert.ok(start > 0, 'in regole.md non c’è più la tabella dei flussi')
  const inTable = new Set<number>()
  for (const row of doc.slice(start, doc.indexOf('\n\n', start)).split('\n').slice(2)) {
    for (const part of row.split('|')[2].split(',')) {
      const [from, to] = part.trim().split('-').map(Number)
      for (let stream = from; stream <= (to ?? from); stream++) {
        assert.ok(!inTable.has(stream), `nella tabella il flusso ${stream} c’è due volte`)
        inTable.add(stream)
      }
    }
  }
  assert.ok(inTable.size >= 38, `della tabella si leggono solo ${inTable.size} flussi: quando la prova è nata erano 38`)
  for (const [name, stream] of Object.entries(STREAM)) assert.ok(inTable.has(stream), `${name}: il flusso ${stream} non è nella tabella`)
})
