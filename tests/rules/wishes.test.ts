// Chi vorrebbe venire, e che cosa gli serve. I numeri attesi sono riscritti a mano dal capitolo 4. I codici sono in fondo ai nomi finché
// nessuno entra davvero: questi conti non sono ancora attaccati al gioco.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listOf as articlesOf, neededBy, weightOf, wishesOf } from '../../src/rules/customers/wishes'
import type { PhotoState } from '../../src/rules/state'

const HOUR = 60_000, DAY = 24 * HOUR
/** Solo i prodotti della lista. */
const listOf = (...about: Parameters<typeof articlesOf>): string[] => articlesOf(...about).map(({ product }) => product)
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const PANTRY = ['couscous', 'flour', 'olive-oil', 'penne', 'polenta', 'rice', 'salt', 'spaghetti', 'sugar', 'vinegar']
const CHILLED = ['butter', 'cream', 'eggs', 'fresh-milk', 'fresh-pasta', 'lactose-free-milk', 'mozzarella', 'pudding', 'ricotta', 'yogurt']
/** Quante volte su cento è vero, per molti clienti di molti giorni. */
const often = (days: number, people: number, is: (seed: number, visit: { group: number; day: number }) => boolean): number => {
  let yes = 0
  for (const day of range(days)) for (const group of range(people)) if (is(7, { group, day: day + 1 })) yes++
  return (yes * 100) / (days * people)
}
const near = (found: number, wanted: number, by: number, what: string): void => assert.ok(Math.abs(found - wanted) <= by, `${what}: ${found}, e non ${wanted}`)

test('CL-15: da lunedì a domenica vorrebbero venire 104, 117, 111, 130, 150, 156 e 143 persone, e la settimana dopo lo stesso', () => {
  assert.deepEqual(range(14).map((day) => wishesOf(1, day + 1).length), [104, 117, 111, 130, 150, 156, 143, 104, 117, 111, 130, 150, 156, 143])
})

test('CL-16: ogni fascia ha i suoi clienti su cento, e dentro la fascia il minuto è a sorte', () => {
  const ends = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24], TABLE = [[1, 2, 11, 14, 13, 11, 21, 21, 5, 1], [1, 2, 10, 13, 9, 17, 28, 14, 4, 2]]
  for (const [row, days] of [[0, 1, 2, 3, 4], [5, 6]].entries()) {
    const found = ends.map(() => 0), early = ends.map(() => 0)
    let all = 0
    for (const seed of range(150)) for (const weekday of days) {
      const day = weekday + 1 + 7 * (seed % 3)
      for (const { at } of wishesOf(seed, day)) {
        const time = at - (day - 1) * DAY
        assert.ok(time >= 0 && time < DAY)
        const band = ends.findIndex((end) => time < end * HOUR), from = band === 0 ? 0 : ends[band - 1]
        found[band]++
        all++
        if (time - from * HOUR < ((ends[band] - from) * HOUR) / 2) early[band]++
      }
    }
    for (const [band, wanted] of TABLE[row].entries()) {
      near((found[band] * 100) / all, wanted, 0.7, `riga ${row}, fino alle ${ends[band]}`)
      if (wanted > 8) near((early[band] * 100) / found[band], 50, 2, `riga ${row}, nella prima metà della fascia che finisce alle ${ends[band]}`)
    }
  }
})

test('CL-13: chi vorrebbe venire è già deciso, in ordine di minuto: lo dicono il seme e il giorno, e nient’altro', () => {
  const [one, again, later, other] = [wishesOf(5, 3), wishesOf(5, 3), wishesOf(5, 10), wishesOf(6, 3)]
  assert.deepEqual(one, again)
  assert.deepEqual(one.map(({ group }) => group).sort((a, b) => a - b), range(111))
  for (const [i, { at }] of one.entries()) if (i > 0) assert.ok(at >= one[i - 1].at)
  // un altro mercoledì, e un'altra partita, hanno altri minuti
  const times = (wishes: typeof one, day: number): number[] => wishes.map(({ at }) => at - (day - 1) * DAY)
  assert.notDeepEqual(times(one, 3), times(later, 10))
  assert.notDeepEqual(one, other)
})

test('CL-44, CL-45: il peso di un prodotto è quello del suo reparto per la richiesta', () => {
  // in millesimi: banco frigo 13, dispensa 9; alta 3, media 2, bassa 1
  assert.deepEqual(['fresh-milk', 'butter', 'spaghetti', 'olive-oil', 'couscous'].map(weightOf), [39_000, 26_000, 27_000, 18_000, 9_000])
  assert.throws(() => weightOf('paper-bags'), /paper-bags/)
})

test('CL-144: ogni prodotto serve con una probabilità su cento di 2,5 volte il suo peso', () => {
  // il latte quasi sempre, l'olio quasi una volta su due
  for (const [product, wanted] of [['fresh-milk', 97.5], ['spaghetti', 67.5], ['olive-oil', 45], ['couscous', 22.5]] as const) {
    near(often(60, 200, (seed, visit) => neededBy(seed, visit, [product]).length === 1), wanted, 1.3, product)
  }
  // un prodotto in più fra quelli chiesti non cambia né se servono gli altri, né in che ordine
  for (const group of range(300)) {
    const few = neededBy(3, { group, day: 2 }, PANTRY), many = neededBy(3, { group, day: 2 }, [...CHILLED, ...PANTRY])
    assert.deepEqual(many.filter((product) => PANTRY.includes(product)), few)
  }
})

test('CL-40: con meno di quattro prodotti in sala metà delle liste ha un articolo e metà due, nove su dieci fra ciò che ha un ripiano in sala', () => {
  const photo: PhotoState = { asked: [...CHILLED, ...PANTRY], shown: ['fresh-milk', 'spaghetti', 'olive-oil'] }
  let lists = 0, double = 0, items = 0, shown = 0
  for (const day of range(50)) for (const group of range(150)) {
    const list = listOf(11, { group, day: day + 1 }, photo)
    if (list.length === 0) continue
    lists++
    if (list.length === 2) double++
    // del primo articolo: il secondo può non avere più niente fra cui scegliere
    items++
    if (photo.shown.includes(list[0])) shown++
    assert.ok(list.length <= 2, 'più di due articoli')
    assert.equal(new Set(list).size, list.length, 'lo stesso prodotto due volte')
  }
  assert.ok(lists > 7_000, `${lists}`)
  // chi ha due posti ma gli serve una cosa sola resta con un articolo: i doppi sono un po' meno della metà
  assert.ok((double * 100) / lists > 38 && (double * 100) / lists < 50.5, `${(double * 100) / lists}`)
  // nove volte su dieci fra i tre esposti, più le volte in cui fra tutti esce proprio uno di quelli
  assert.ok((shown * 100) / items > 90 && (shown * 100) / items < 94, `${(shown * 100) / items}`)
  // ogni posto ha il suo tiro: capita anche che il primo articolo sia esposto e il secondo no, qualche volta su cento.
  // Qui gli esposti sono dieci, e il secondo posto c'è due volte su tre (CL-12)
  const cold: PhotoState = { asked: [...CHILLED, ...PANTRY], shown: CHILLED }
  const mixed = often(50, 150, (seed, visit) => { const [one, two] = listOf(seed, visit, cold); return CHILLED.includes(one) && PANTRY.includes(two) })
  assert.ok(mixed > 2 && mixed < 5, `${mixed}`)
})

test('CL-12: con almeno quattro prodotti in sala la lista ha da uno a tre articoli, un terzo delle volte ciascuno; di ogni articolo metà delle volte due pezzi', () => {
  // serve quasi sempre tutto: così la lista non resta corta perché mancano le cose da metterci
  const needed = ['fresh-milk', 'yogurt', 'eggs', 'mozzarella', 'spaghetti', 'butter'], lengths = (shown: readonly string[]): number[] => {
    const found = [0, 0, 0, 0]
    let all = 0
    for (const day of range(60)) for (const group of range(150)) {
      if (neededBy(5, { group, day: day + 1 }, shown).length < 3) continue
      found[listOf(5, { group, day: day + 1 }, { asked: needed, shown }).length]++
      all++
    }
    assert.ok(all > 3_000, `${all}`)
    return found.map((times) => (times * 100) / all)
  }
  const four = lengths(needed.slice(0, 4)), three = lengths(needed.slice(0, 3))
  assert.equal(four[0], 0)
  for (const items of [1, 2, 3]) near(four[items], 100 / 3, 2, `${items} articoli`)
  assert.deepEqual([three[0], three[3]], [0, 0])
  for (const items of [1, 2]) near(three[items], 50, 2, `${items} articoli con tre prodotti`)
  // i pezzi: di ogni articolo per conto suo, con pochi prodotti come con tanti
  for (const shown of [needed.slice(0, 1), needed]) {
    const units = range(9_000).flatMap((n) => articlesOf(5, { group: n % 150, day: 1 + Math.floor(n / 150) }, { asked: needed, shown }))
    assert.ok(units.every((article) => article.units === 1 || article.units === 2))
    near((units.filter((article) => article.units === 2).length * 100) / units.length, 50, 1.7, 'due pezzi')
  }
  const pairs = range(9_000).map((n) => articlesOf(5, { group: n % 150, day: 1 + Math.floor(n / 150) }, { asked: needed, shown: needed })).filter(({ length }) => length > 1)
  near((pairs.filter(([a, b]) => a.units === b.units).length * 100) / pairs.length, 50, 2, 'il primo e il secondo uguali')
})

test('CL-40: chi non troverebbe niente di ciò che gli serve resta a casa', () => {
  // in sala c'è solo l'olio, che serve 45 volte su cento: gli altri non partono, anche se gli serve la pasta
  const photo: PhotoState = { asked: PANTRY, shown: ['olive-oil'] }
  near(often(60, 200, (seed, visit) => listOf(seed, visit, photo).length > 0), 45, 1.3, 'chi parte')
  assert.ok(often(20, 100, (seed, visit) => listOf(seed, visit, photo).length === 0 && neededBy(seed, visit, PANTRY).length > 0) > 50)
})

test('CL-39: se nessun prodotto ha un ripiano in sala si sceglie fra tutti quelli aperti; se non è aperto niente, nessuno parte', () => {
  const seen = new Set<string>()
  for (const group of range(300)) for (const product of listOf(1, { group, day: 1 }, { asked: PANTRY, shown: [] })) seen.add(product)
  assert.deepEqual([...seen].sort(), PANTRY)
  assert.ok(range(300).every((group) => listOf(1, { group, day: 1 }, { asked: [], shown: [] }).length === 0))
})

test('CL-43: fra i prodotti che servono gli articoli sono tutti alla pari', () => {
  // due prodotti che servono sempre insieme: primo in lista metà delle volte ognuno
  const pair = ['fresh-milk', 'yogurt'], first = { 'fresh-milk': 0, yogurt: 0 } as Record<string, number>
  let both = 0
  for (const day of range(60)) for (const group of range(150)) {
    if (neededBy(9, { group, day: day + 1 }, pair).length < 2) continue
    both++
    first[listOf(9, { group, day: day + 1 }, { asked: pair, shown: pair })[0]]++
  }
  near((first['fresh-milk'] * 100) / both, 50, 1.7, 'il latte per primo')
})
