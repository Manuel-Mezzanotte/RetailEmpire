import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { ORIGINS, whoIs } from '@/shared/names'

const QUARTER = 10_948   // quanti gruppi ha il quartiere (CL-02)

test('CL-02: gli elenchi dei nomi non cambiano più, nemmeno con un nome in più in fondo', () => {
  // Se questa prova è rossa, chi ha già una partita vede cambiare nome ai suoi clienti: si rimettono gli elenchi com'erano, non si aggiorna l'impronta.
  assert.equal(createHash('sha256').update(JSON.stringify(ORIGINS)).digest('hex').slice(0, 16), 'f0b890401e46c1e0')
})

test('CL-02: lo stesso gruppo della stessa partita è sempre la stessa persona', () => {
  // scritti a mano la prima volta: se uno cambia, è cambiato il modo di tirare a sorte
  assert.deepEqual([0, 1, 5_000, 10_947, 100_001].map((group) => whoIs(7311, group)), [
    { woman: true, name: 'Linda Meli' },
    { woman: false, name: 'Ruggero Spina' },
    { woman: true, name: 'Sara Zheng' },
    { woman: false, name: 'Marco Fantini' },
    { woman: false, name: 'Luciano Filippi' },
  ])
  assert.notDeepEqual(whoIs(7311, 0), whoIs(7312, 0))
})

test('CL-02: in un elenco nessun nome c’è due volte, e un cognome sta in un posto solo', () => {
  for (const { women, men, surnames } of ORIGINS) {
    for (const list of [women, men, surnames]) {
      assert.equal(new Set(list).size, list.length, `doppio fra ${list[0]} e ${list.at(-1)}`)
      for (const name of list) assert.match(name, /^\p{Lu}[\p{L}’ ]*\p{L}$/u)
    }
  }
  const surnames = ORIGINS.flatMap((origin) => origin.surnames)
  assert.equal(new Set(surnames).size, surnames.length)
})

test('CL-02: metà donne e metà uomini, e il nome va d’accordo', () => {
  let women = 0
  for (let group = 0; group < QUARTER; group++) {
    const { woman, name } = whoIs(42, group)
    if (woman) women += 1
    const origin = ORIGINS.find(({ surnames }) => surnames.some((surname) => name.endsWith(` ${surname}`)))
    assert.ok(origin, name)
    assert.ok((woman ? origin.women : origin.men).some((first) => name.startsWith(`${first} `)), name)
  }
  assert.ok(women > QUARTER * 0.47 && women < QUARTER * 0.53, `${women} donne su ${QUARTER}`)
})

test('CL-02: in un negozio con 100 clienti due con lo stesso nome sono rari', () => {
  let shops = 0
  for (let seed = 0; seed < 500; seed++) {
    const names = Array.from({ length: 100 }, (_, place) => whoIs(seed, (place * 7_919 + seed) % QUARTER).name)
    if (new Set(names).size < names.length) shops += 1
  }
  assert.ok(shops < 60, `in ${shops} negozi su 500 due clienti hanno lo stesso nome`)
})
