// Chi vorrebbe venire, e che cosa gli serve. I numeri attesi sono riscritti a mano dal capitolo 4.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS } from '../../src/catalog'
import { homeOf } from '../../src/rules/customers/neighbourhood'
import { budgetOf, isWorthIt, listOf as articlesOf, neededBy, weightOf, wishesOf, type Article, type Circumstances } from '../../src/rules/customers/wishes'
import type { PhotoState } from '../../src/rules/state'

const HOUR = 60_000, DAY = 24 * HOUR
const range = (n: number, from = 0): number[] => Array.from({ length: n }, (_, i) => from + i)
/** I gruppi di ogni profilo, con i numeri della tabella di CL-08. */
const STUDENTS = range(785), WORKERS = range(1_540, 785), FAMILIES = range(3_420, 2_325), SENIORS = range(630, 5_745), WEALTHY = range(1_230, 6_375), VISITORS = range(1_988, 7_605), TECH = range(1_355, 9_593)
/** I primi sette giorni di apertura; dopo, chi non è mai venuto; e chi è già entrato da poco. */
const NEW: Circumstances = { isNew: true, knows: false }, USUAL: Circumstances = { isNew: false, knows: false }, KNOWS: Circumstances = { isNew: false, knows: true }
type Visit = { readonly group: number; readonly day: number }
/** Solo i prodotti della lista. */
const listOf = (...about: Parameters<typeof articlesOf>): string[] => articlesOf(...about).map(({ product }) => product)
const PANTRY = ['couscous', 'flour', 'olive-oil', 'penne', 'polenta', 'rice', 'salt', 'spaghetti', 'sugar', 'vinegar']
const CHILLED = ['butter', 'cream', 'eggs', 'fresh-milk', 'fresh-pasta', 'lactose-free-milk', 'mozzarella', 'pudding', 'ricotta', 'yogurt']
/** Ogni visita di quei gruppi in quei giorni, dal primo. */
const visits = (groups: readonly number[], days: number): Visit[] => range(days, 1).flatMap((day) => groups.map((group) => ({ group, day })))
/** Quante volte su cento è vero. */
const often = <T>(all: readonly T[], is: (one: T) => boolean): number => (all.filter(is).length * 100) / all.length
const near = (found: number, wanted: number, by: number, what: string): void => assert.ok(Math.abs(found - wanted) <= by, `${what}: ${found}, e non ${wanted}`)
const isOf = (department: string) => (product: string): boolean => PRODUCTS.find(({ id }) => id === product)?.department === department

test('CL-15, CL-05: da lunedì a domenica le visite possibili sono in media 678, 763, 720, 848, 975, 1.120 e 1.026', () => {
  const means = range(7, 1).map((weekday) => { const some = range(30).map((seed) => wishesOf(seed, weekday + 7 * (seed % 5), false).length); return some.reduce((sum, one) => sum + one, 0) / some.length })
  for (const [i, wanted] of [678, 763, 720, 848, 975, 1_120, 1_026].entries()) near(means[i], wanted, 18, `il giorno ${i + 1} della settimana`)
  // ogni profilo con il suo ritmo: un cliente anziano una volta ogni sette giorni, un appassionato di tecnologia ogni 56
  const thursdays = range(60).flatMap((seed) => wishesOf(seed, 4, false).map(({ group }) => homeOf(group).profile)), count = (profile: string): number => thursdays.filter((one) => one === profile).length / 60
  for (const [profile, wanted] of [['student', 78.5], ['worker', 154], ['family', 342], ['senior', 90], ['wealthy', 87.9], ['visitor', 71], ['techFan', 24.2]] as const) near(count(profile), wanted, 5, profile)
})

test('CL-146: nei primi sette giorni vengono gli stessi, più un quarto dei Vicini', () => {
  let usual = 0, more = 0
  for (const seed of range(60)) {
    const old = wishesOf(seed, 4, false), fresh = wishesOf(seed, 4, true), before = new Map(old.map(({ group, at }) => [group, at]))
    // chi sarebbe venuto comunque viene, allo stesso minuto
    assert.deepEqual(fresh.filter(({ group }) => before.has(group)), old)
    const added = fresh.filter(({ group }) => !before.has(group))
    assert.ok(added.every(({ group }) => homeOf(group).zone === 0))
    usual += old.filter(({ group }) => homeOf(group).zone === 0).length
    more += added.length
  }
  near((more * 100) / usual, 25, 2, 'i Vicini in più')
})

test('CL-16: ogni profilo ha le sue ore dal lunedì al venerdì, e il sabato e la domenica sono uguali per tutti; dentro la fascia il minuto è a sorte', () => {
  const ends = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24], TABLE: Readonly<Record<string, readonly number[]>> = {
    student: [1, 2, 6, 8, 20, 20, 18, 14, 8, 3], worker: [1, 4, 5, 5, 30, 6, 14, 27, 6, 2], family: [0, 1, 10, 14, 6, 10, 28, 26, 4, 1], senior: [0, 3, 36, 32, 6, 8, 11, 4, 0, 0],
    wealthy: [0, 1, 8, 22, 10, 13, 22, 18, 5, 1], visitor: [2, 2, 9, 15, 16, 14, 17, 15, 7, 3], techFan: [0, 0, 5, 10, 14, 15, 24, 25, 6, 1], weekend: [1, 2, 10, 13, 9, 17, 28, 14, 4, 2],
  }
  const found = new Map(Object.keys(TABLE).map((row) => [row, { bands: ends.map(() => 0), early: ends.map(() => 0) }]))
  for (const seed of range(180)) {
    const day = 1 + (seed % 21)
    for (const { group, at } of wishesOf(seed, day, false)) {
      const time = at - (day - 1) * DAY, band = ends.findIndex((end) => time < end * HOUR), from = band === 0 ? 0 : ends[band - 1]
      assert.ok(time >= 0 && band >= 0)
      const row = found.get((day - 1) % 7 >= 5 ? 'weekend' : homeOf(group).profile)!
      row.bands[band]++
      if (time - from * HOUR < ((ends[band] - from) * HOUR) / 2) row.early[band]++
    }
  }
  for (const [name, { bands, early }] of found) {
    const all = bands.reduce((sum, one) => sum + one, 0)
    for (const [band, wanted] of TABLE[name].entries()) {
      near((bands[band] * 100) / all, wanted, 2, `${name}, fino alle ${ends[band]}`)
      if (name === 'weekend' && wanted > 8) near((early[band] * 100) / bands[band], 50, 2, `nella prima metà della fascia che finisce alle ${ends[band]}`)
    }
  }
})

test('CL-13, CL-14: chi vorrebbe venire è già deciso, in ordine di minuto: lo dicono il seme e il giorno, e nient’altro', () => {
  const [one, again, later, other] = [wishesOf(5, 3, false), wishesOf(5, 3, false), wishesOf(5, 10, false), wishesOf(6, 3, false)]
  assert.deepEqual(one, again)
  assert.equal(new Set(one.map(({ group }) => group)).size, one.length)
  for (const [i, { at }] of one.entries()) if (i > 0) assert.ok(at >= one[i - 1].at)
  // un altro mercoledì, e un'altra partita, hanno altre persone
  const who = (wishes: typeof one): number[] => wishes.map(({ group }) => group)
  assert.notDeepEqual(who(one), who(later))
  assert.notDeepEqual(who(one), who(other))
})

test('CL-03, CL-18: con quell’attrattiva parte chi ha una soglia che non la supera: sotto il primo numero della zona nessuno, dal secondo tutti', () => {
  // un gruppo di ogni zona: i primi e gli ultimi studenti, e quelli in mezzo
  const zones = [range(170), range(300, 170), range(210, 470), range(105, 680)].map((groups) => visits(groups, 40))
  const TABLE: readonly (readonly [attraction: number, inEachZone: readonly number[]])[] = [
    [0, [0, 0, 0, 0]], [30, [50, 0, 0, 0]], [50, [83.3, 0, 0, 0]], [52, [86.7, 5.3, 0, 0]], [60, [100, 26.3, 0, 0]], [78, [100, 73.7, 50, 23.5]], [88, [100, 100, 77.8, 52.9]], [96, [100, 100, 100, 76.5]], [104, [100, 100, 100, 100]],
  ]
  for (const [attraction, wanted] of TABLE) for (const [zone, all] of zones.entries()) {
    const found = often(all, (visit) => isWorthIt(3, visit, attraction)), is = wanted[zone]
    if (is === 0 || is === 100) assert.equal(found, is, `attrattiva ${attraction}, zona ${zone}`)
    else near(found, is, 2, `attrattiva ${attraction}, zona ${zone}`)
  }
  // più attrattiva ne porta altri, e non cambia quelli di prima
  for (const visit of zones[1]) if (isWorthIt(3, visit, 60)) assert.ok(isWorthIt(3, visit, 70))
})

test('CL-43, CL-44, CL-45: il peso di un prodotto è quello del suo reparto per la richiesta, quattro volte tanto per chi preferisce il reparto, ottanta per la tecnologia', () => {
  // in millesimi: banco frigo 13, dispensa 9; alta 3, media 2, bassa 1
  assert.deepEqual(['fresh-milk', 'butter', 'spaghetti', 'olive-oil', 'couscous'].map((product) => weightOf(product, 'family')), [39_000, 26_000, 27_000, 18_000, 9_000])
  assert.deepEqual([weightOf('fresh-milk', 'senior'), weightOf('beer', 'worker'), weightOf('beer', 'senior')], [156_000, 120_000, 30_000])
  // elettronica 0,02: alta 3, per ottanta
  assert.deepEqual([weightOf('smartphones', 'family'), weightOf('smartphones', 'techFan')], [60, 4_800])
  assert.throws(() => weightOf('paper-bags', 'family'), /paper-bags/)
})

test('CL-144: ogni prodotto serve con una probabilità su cento di 2,5 volte il suo peso', () => {
  // alle famiglie, che non preferiscono questi reparti, il latte quasi sempre e l'olio quasi una volta su due; ai clienti anziani servono sempre tutti e due
  for (const [product, wanted] of [['fresh-milk', 97.5], ['spaghetti', 67.5], ['olive-oil', 45], ['couscous', 22.5]] as const) {
    near(often(visits(FAMILIES, 4), (visit) => neededBy(7, visit, [product]).length === 1), wanted, 1.3, product)
  }
  assert.equal(often(visits(SENIORS, 4), (visit) => neededBy(7, visit, ['fresh-milk', 'olive-oil']).length === 2), 100)
  // un prodotto in più fra quelli chiesti non cambia né se servono gli altri, né in che ordine
  for (const group of range(300, 2_200)) {
    const few = neededBy(3, { group, day: 2 }, PANTRY), many = neededBy(3, { group, day: 2 }, [...CHILLED, ...PANTRY])
    assert.deepEqual(many.filter((product) => PANTRY.includes(product)), few)
  }
})

test('CL-40: nei primi sette giorni metà delle liste ha un articolo e metà due, anche con tanti prodotti, nove su dieci fra ciò che ha un ripiano in sala', () => {
  const photo: PhotoState = { asked: [...CHILLED, ...PANTRY], shown: ['fresh-milk', 'spaghetti', 'olive-oil'] }
  // ai clienti anziani questi prodotti servono quasi tutti: così la lista non resta corta perché mancano le cose da metterci
  const few = visits(SENIORS, 12).map((visit) => listOf(11, visit, photo, NEW)), many = visits(SENIORS, 12).map((visit) => listOf(11, visit, { ...photo, shown: photo.asked }, NEW))
  for (const lists of [few, many]) {
    for (const list of lists) assert.ok(list.length >= 1 && list.length <= 2 && new Set(list).size === list.length, list.join(', '))
    near(often(lists, ({ length }) => length === 2), 50, 2, 'due articoli')
  }
  // nove volte su dieci fra i tre esposti, più le volte in cui fra tutti, che sono quasi venti, esce proprio uno di quelli
  near(often(few, ([first]) => photo.shown.includes(first)), 90 + (10 * 3) / 19.7, 1.3, 'il primo fra gli esposti')
})

test('CL-40: nei primi sette giorni chi non troverebbe niente di ciò che gli serve resta a casa', () => {
  // in sala c'è solo l'olio, che alle famiglie serve 45 volte su cento: gli altri non partono, anche se gli serve la pasta
  const photo: PhotoState = { asked: PANTRY, shown: ['olive-oil'] }, all = visits(FAMILIES, 3)
  near(often(all, (visit) => listOf(7, visit, photo, NEW).length > 0), 45, 1.3, 'chi parte')
  assert.ok(often(all, (visit) => listOf(7, visit, photo, NEW).length === 0 && neededBy(7, visit, PANTRY).length > 0) > 50)
})

test('CL-145: dopo i primi sette giorni metà di loro viene lo stesso, e non trova niente; chi è già entrato da poco lo sa, e resta a casa', () => {
  const photo: PhotoState = { asked: [...PANTRY, 'red-wine'], shown: ['red-wine'] }
  const disappointed = visits(FAMILIES, 3).filter((visit) => { const needed = neededBy(7, visit, photo.asked); return needed.length > 0 && !needed.includes('red-wine') })
  assert.ok(disappointed.length > 2_000)
  near(often(disappointed, (visit) => listOf(7, visit, photo, USUAL).length > 0), 50, 1.7, 'chi parte')
  for (const visit of disappointed) {
    assert.ok(!listOf(7, visit, photo, USUAL).includes('red-wine'))
    assert.deepEqual(listOf(7, visit, photo, KNOWS), [])
  }
  // se invece qualcosa c'è vengono tutti e due, con la stessa lista
  for (const visit of visits(SENIORS, 1)) assert.deepEqual(listOf(7, visit, { asked: PANTRY, shown: ['rice'] }, KNOWS), listOf(7, visit, { asked: PANTRY, shown: ['rice'] }, USUAL))
})

test('CL-39: se nessun prodotto ha un ripiano in sala nei primi giorni si sceglie fra tutti quelli aperti; se non è aperto niente, nessuno parte', () => {
  const seen = new Set(visits(FAMILIES, 1).flatMap((visit) => listOf(1, visit, { asked: PANTRY, shown: [] }, NEW)))
  assert.deepEqual([...seen].sort(), PANTRY)
  for (const today of [NEW, USUAL]) assert.ok(visits(SENIORS, 1).every((visit) => listOf(1, visit, { asked: [], shown: [] }, today).length === 0))
})

const FOOD = PRODUCTS.filter(({ department }) => ['dept-chilled', 'dept-bakery', 'dept-pantry', 'dept-vegetables', 'dept-fruit', 'dept-drinks', 'dept-canned-goods', 'dept-snacks', 'dept-deli', 'dept-meat-fish', 'dept-breakfast', 'dept-frozen', 'dept-household', 'dept-personal-care', 'dept-pets'].includes(department)).map(({ id }) => id)
/** Quante liste su cento hanno tanti articoli. */
const lengths = (lists: readonly (readonly unknown[])[]): ReadonlyMap<number, number> => new Map([...new Set(lists.map(({ length }) => length))].sort((a, b) => a - b).map((many) => [many, often(lists, ({ length }) => length === many)]))
const sixths = (found: ReadonlyMap<number, number>, wanted: Readonly<Record<number, number>>, what: string): void => {
  assert.deepEqual([...found.keys()].map(String), Object.keys(wanted), what)
  for (const [many, part] of Object.entries(wanted)) near(found.get(Number(many))!, (part * 100) / 6, 2, `${what}: ${many} articoli`)
}

test('CL-41: dopo i primi sette giorni più prodotti ci sono in sala e più la lista è lunga; con meno di dodici non ne chiede mai più della metà', () => {
  // un cliente anziano ne vorrebbe da 3 a 8, ognuno una volta su sei. Questi reparti gli servono quasi per intero
  const his = ['dept-chilled', 'dept-bakery', 'dept-pantry', 'dept-vegetables', 'dept-fruit'].flatMap((department) => FOOD.filter(isOf(department))), all = visits(SENIORS, 12)
  const of = (shown: readonly string[]): ReadonlyMap<number, number> => lengths(all.map((visit) => listOf(7, visit, { asked: FOOD, shown }, USUAL)))
  sixths(of(his.slice(0, 1)), { 1: 6 }, 'un prodotto')
  // 400 + √(1.500 × 4) = 477 millesimi: 1, 2, 2, 3, 3 e 4, e al massimo due
  sixths(of(his.slice(0, 4)), { 1: 1, 2: 5 }, 'quattro prodotti')
  // il 52%: 2, 2, 3, 3, 4 e 4
  sixths(of(his.slice(0, 10)), { 2: 2, 3: 2, 4: 2 }, 'dieci prodotti')
  // il 64%: 2, 3, 3, 4, 5 e 5
  sixths(of(his.slice(0, 40)), { 2: 1, 3: 2, 4: 1, 5: 2 }, 'quaranta prodotti')
  // il 75%: 2, 3, 4, 4, 5 e 6. Per riempire la sala bastano cose che non gli servono
  const filled = (many: number): string[] => [...his, ...PRODUCTS.map(({ id }) => id).filter((id) => !his.includes(id) && id !== 'paper-bags')].slice(0, many)
  sixths(of(filled(80)), { 2: 1, 3: 1, 4: 2, 5: 1, 6: 1 }, 'ottanta prodotti')
  sixths(of(filled(240)), { 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }, 'duecentoquaranta prodotti')
})

test('CL-42: una famiglia su cinque nei giorni feriali, e tre su cinque il sabato e la domenica, fanno la spesa grande, da 14 a 24 articoli', () => {
  const photo = { asked: FOOD, shown: [...FOOD, ...PRODUCTS.map(({ id }) => id).filter((id) => !FOOD.includes(id) && id !== 'paper-bags')].slice(0, 240) }
  for (const [days, wanted] of [[[1, 2, 3, 4, 5], 20], [[6, 7], 60]] as const) {
    const lists = days.flatMap((day) => FAMILIES.slice(0, 900).map((group) => listOf(7, { group, day }, photo, USUAL).length))
    near(often(lists, (length) => length >= 14), wanted, 2.5, `i giorni ${days.join(', ')}`)
    assert.ok(lists.every((length) => (length >= 7 && length <= 12) || (length >= 14 && length <= 24)), `${[...new Set(lists)].sort((a, b) => a - b).join(', ')}`)
  }
  // gli altri no: chi compra di più ne vuole quattordici, e nessuno di più
  const other = lengths(visits(WEALTHY, 2).map((visit) => listOf(7, visit, photo, USUAL)))
  assert.deepEqual([Math.min(...other.keys()), Math.max(...other.keys())], [6, 14])
})

test('CL-46: dopo i primi sette giorni 85 articoli su 100 si scelgono fra ciò che ha un ripiano in sala; quando non ne restano la lista è più corta', () => {
  const chilled = FOOD.filter(isOf('dept-chilled')), photo: PhotoState = { asked: [...chilled, ...PANTRY], shown: chilled }, all = visits(SENIORS, 12)
  const first = all.map((visit) => listOf(7, visit, photo, USUAL)[0])
  // più le volte in cui fra tutti, che a un cliente anziano servono quasi sempre, esce uno dei diciassette del banco frigo
  near(often(first, (product) => chilled.includes(product)), 85 + (15 * 17) / 26.7, 1, 'il primo articolo')
  // dodici prodotti in sala, e gliene serve uno solo
  const lonely: PhotoState = { asked: ['rice', 'salt', 'flour'], shown: ['rice', ...FOOD.filter(isOf('dept-pets')), 'beer'] }
  const short = all.map((visit) => listOf(7, visit, lonely, USUAL))
  assert.ok(short.every((list) => list.length >= 1 && new Set(list).size === list.length))
  assert.ok(often(short, ({ length }) => length === 1) > 40, 'la lista resta corta')
})

test('CL-43: fra i prodotti che servono gli articoli sono tutti alla pari', () => {
  // due prodotti che a un cliente anziano servono sempre: primo in lista metà delle volte ognuno
  const pair = ['fresh-milk', 'yogurt'], first = visits(SENIORS, 15).map((visit) => listOf(9, visit, { asked: pair, shown: pair }, USUAL)[0])
  near(often(first, (product) => product === 'fresh-milk'), 50, 1.7, 'il latte per primo')
})

/** Gli articoli di chi ha bisogno solo di quel prodotto. */
const only = (groups: readonly number[], product: string, days = 12): readonly Article[] => visits(groups, days).flatMap((visit) => articlesOf(7, visit, { asked: [product], shown: [product] }, USUAL))

test('CL-47: quanti pezzi lo dice il prezzo consigliato; di Bevande e di Forno e dolci se ne prende il doppio, tranne crostata e torta di mele', () => {
  const TABLE: readonly (readonly [product: string, groups: readonly number[], pieces: Readonly<Record<number, number>>])[] = [
    ['fresh-milk', SENIORS, { 1: 45, 2: 35, 3: 15, 4: 5 }], ['rice', SENIORS, { 1: 85, 2: 15 }], ['aged-cheese', SENIORS, { 1: 85, 2: 15 }], ['smartphones', TECH, { 1: 100 }],
    ['beer', WORKERS, { 2: 45, 4: 35, 6: 15, 8: 5 }], ['sparkling-wine', STUDENTS, { 2: 85, 4: 15 }], ['baguette', SENIORS, { 2: 45, 4: 35, 6: 15, 8: 5 }], ['jam-tart', SENIORS, { 1: 85, 2: 15 }], ['apple-pie', SENIORS, { 1: 85, 2: 15 }],
  ]
  for (const [product, groups, pieces] of TABLE) {
    const all = only(groups, product)
    assert.ok(all.length > 1_500, `${product}: ${all.length}`)
    assert.deepEqual([...new Set(all.map(({ units }) => units))].sort((a, b) => a - b).map(String), Object.keys(pieces), product)
    for (const [units, wanted] of Object.entries(pieces)) near(often(all, (one) => one.units === Number(units)), wanted, 2.5, `${product}, ${units} pezzi`)
  }
})

test('CL-48: il primo articolo è sempre essenziale; degli altri 20 su 100 sono essenziali, 45 normali e 35 facoltativi', () => {
  const lists = visits(SENIORS, 8).map((visit) => articlesOf(7, visit, { asked: FOOD, shown: FOOD }, USUAL)), others = lists.flatMap((list) => list.slice(1))
  assert.ok(lists.every(([first]) => first.matters === 'essential'))
  for (const [matters, wanted] of [['essential', 20], ['normal', 45], ['optional', 35]] as const) near(often(others, (one) => one.matters === matters), wanted, 1.5, matters)
})

test('CL-49: il budget è in euro interi fra i due numeri del profilo, e se la lista costa di più è quel costo più il 10%, all’euro sopra', () => {
  const one = (product: string, units = 1): readonly Article[] => [{ product, units, matters: 'essential' }]
  for (const [groups, least, most] of [[STUDENTS, 800, 2_000], [WORKERS, 1_200, 4_000], [FAMILIES, 6_000, 18_000], [SENIORS, 2_000, 6_000], [WEALTHY, 10_000, 40_000], [VISITORS, 1_500, 6_000], [TECH, 20_000, 150_000]] as const) {
    const all = visits(groups, 20).map((visit) => budgetOf(7, visit, one('rice')))
    assert.ok(Math.min(...all) >= least && Math.max(...all) <= most && all.every((budget) => budget % 100 === 0), `${least}–${most}`)
    near((all.reduce((sum, budget) => sum + budget, 0) * 100) / all.length / ((least + most) / 2), 100, 1.5, `la metà fra ${least} e ${most}`)
  }
  // un televisore costa 549 €: uno studente esce con 604 €, e non con 603,90 €. Cento bottiglie di latte costano 160 €: 176 € è già intero, e resta quello
  assert.deepEqual([budgetOf(7, { group: 3, day: 1 }, one('televisions')), budgetOf(7, { group: 3, day: 1 }, one('fresh-milk', 100))], [60_400, 17_600])
  for (const visit of visits(TECH, 1)) { const budget = budgetOf(7, visit, one('televisions')), drawn = budgetOf(7, visit, []); assert.equal(budget, drawn < 54_900 ? 60_400 : drawn) }
})

test('CL-21: gli appassionati di tecnologia non vengono senza Elettronica né Elettrodomestici; il primo articolo è sempre di lì, e solo lì guardano per decidere', () => {
  const tech = PRODUCTS.filter(({ department }) => department === 'dept-electronics' || department === 'dept-appliances').map(({ id }) => id), all = visits(TECH, 4)
  for (const today of [NEW, USUAL]) assert.ok(all.every((visit) => listOf(7, visit, { asked: FOOD, shown: FOOD }, today).length === 0))
  for (const today of [NEW, USUAL]) {
    const lists = all.map((visit) => listOf(7, visit, { asked: [...FOOD, ...tech], shown: [...FOOD, ...tech] }, today)).filter(({ length }) => length > 0)
    assert.ok(lists.length > 1_000)
    assert.ok(lists.every(([first]) => tech.includes(first)))
    assert.ok(lists.some((list) => list.slice(1).some((product) => !tech.includes(product))), 'dopo il primo prende anche altro')
  }
  // in sala c'è da mangiare, e di tecnologia niente: chi è già entrato lo sa, degli altri viene metà
  const empty: PhotoState = { asked: [...FOOD, ...tech], shown: FOOD }, wanting = all.filter((visit) => neededBy(7, visit, tech).length > 0)
  assert.ok(wanting.every((visit) => listOf(7, visit, empty, KNOWS).length === 0))
  near(often(wanting, (visit) => tech.includes(listOf(7, visit, empty, USUAL)[0])), 50, 2.5, 'chi parte')
})
