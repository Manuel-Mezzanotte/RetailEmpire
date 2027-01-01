// I numeri di chi abita intorno e delle loro liste (capitolo 4). Le tabelle sono riscritte qui a mano, riga per riga, come stanno nel capitolo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as catalog from '../../src/catalog'

const ROWS = ['student', 'worker', 'family', 'senior', 'wealthy', 'visitor', 'techFan'] as const
const sum = (all: readonly number[]): number => all.reduce((total, one) => total + one, 0)
/** Una riga del capitolo, con i suoi numeri separati da spazi. */
const table = (text: string): string[][] => text.trim().split('\n').map((line) => line.trim().split(/\s+/))

test('i numeri di CL-03: quattro zone, con i gruppi, i mezzi e l’attrattiva da cui si muovono', () => {
  const inChapter = table(`
    1182 90 7 0 3 0 60
    2171 50 10 5 35 50 88
    3228 3 3 4 90 60 96
    4367 0 0 2 98 70 104`).map((row) => row.map(Number))
  const inCode = catalog.ZONES.map(({ travel: { foot, bike, motorcycle, car }, nobody, everybody }, zone) => [sum(catalog.GROUPS.map(([, each]) => each[zone])), foot, bike, motorcycle, car, nobody, everybody])
  assert.deepEqual(inCode, inChapter)
  for (const { id, travel } of catalog.ZONES) assert.equal(sum(Object.values(travel)), 100, id)
})

test('i numeri di CL-05: ogni quanto viene, quanti articoli, quanti soldi, quanta pazienza, che passo e in quanti', () => {
  const inChapter = {
    student: [10, '2–4', '8–20', 50, 110, '80 20'], worker: [10, '3–6', '12–40', 40, 120, '100'], family: [10, '7–12', '60–180', 60, 90, '0 60 30 10'],
    senior: [7, '3–8', '20–60', 75, 70, '75 25'], wealthy: [14, '6–14', '100–400', 50, 100, '60 40'], visitor: [28, '1–4', '15–60', 45, 90, '65 35'],
    techFan: [56, '1–3', '200–1500', 60, 100, '75 25'],
  }
  assert.deepEqual(Object.fromEntries(Object.entries(catalog.PROFILE_NUMBERS).map(([profile, { every, items, budget, patience, pace, people }]) =>
    [profile, [every, items.join('–'), budget.map((cents) => cents / 100).join('–'), patience / 1_000, pace / 10, people.join(' ')]])), inChapter)
  for (const { people } of Object.values(catalog.PROFILE_NUMBERS)) assert.equal(sum(people), 100)
})

test('i numeri di CL-06 e CL-07: come reagisce ogni profilo, e che cosa per lui pesa il doppio', () => {
  const inChapter = table('25 80 30 \n 45 60 15 \n 35 60 25 \n 50 35 10 \n 40 40 25 \n 15 75 50 \n 70 30 15').map((row) => row.map(Number))
  assert.deepEqual(ROWS.map((profile) => { const { leavesAll, takesSimilar, buysOnImpulse } = catalog.REACTIONS[profile]; return [leavesAll, takesSimilar, buysOnImpulse] }), inChapter)
  assert.equal(catalog.WEIGHS_MORE.times, 2)
  assert.deepEqual(Object.values(catalog.WEIGHS_MORE.on), ['prices', 'queue', 'parking', 'walking', 'shopCare', 'impulseAtEntrance', 'favouriteDepartment', 'missingTech'])
})

test('i numeri di CL-08 e CL-02: 10.948 gruppi, profilo per profilo e zona per zona', () => {
  const inChapter = table(`
    student 170 300 210 105 785
    worker 220 465 520 335 1540
    family 140 405 1090 1785 3420
    senior 205 210 145 70 630
    wealthy 55 150 365 660 1230
    visitor 392 476 448 672 1988
    techFan 0 165 450 740 1355`)
  assert.deepEqual(catalog.GROUPS.map(([profile, each]) => [profile, ...each.map(String), String(sum(each))]), inChapter)
  assert.equal(sum(catalog.GROUPS.flatMap(([, each]) => each)), 10_948)
  assert.equal(catalog.PATIENCE_SPREAD, 200)
})

test('i numeri di CL-15 e CL-146: i giorni della settimana; le famiglie nel fine settimana, e i vicini nei primi sette giorni, un quarto in più', () => {
  assert.deepEqual(catalog.WEEKDAYS, [800, 900, 850, 1_000, 1_150, 1_200, 1_100])
  assert.deepEqual([catalog.FAMILY_WEEKEND, catalog.NEW_SHOP], [1_250, { days: 7, nextDoor: 1_250 }])
  // il giovedì le visite possibili sono 848
  assert.equal(Math.round(sum(catalog.GROUPS.map(([profile, each]) => sum(each) / catalog.PROFILE_NUMBERS[profile].every))), 848)
})

test('i numeri di CL-16: le dieci fasce, una riga per profilo dal lunedì al venerdì e una sola il sabato e la domenica', () => {
  const inChapter = table(`
    1 2 6 8 20 20 18 14 8 3
    1 4 5 5 30 6 14 27 6 2
    0 1 10 14 6 10 28 26 4 1
    0 3 36 32 6 8 11 4 0 0
    0 1 8 22 10 13 22 18 5 1
    2 2 9 15 16 14 17 15 7 3
    0 0 5 10 14 15 24 25 6 1
    1 2 10 13 9 17 28 14 4 2`).map((row) => row.map(Number))
  assert.deepEqual([...ROWS.map((profile) => catalog.WEEKDAY_HOURS[profile]), catalog.WEEKEND_HOURS], inChapter)
  for (const row of inChapter) assert.equal(sum(row), 100)
  assert.deepEqual([catalog.DAY_BANDS.map((end) => end / 60_000), catalog.WEEKEND_FROM], [[6, 8, 10, 12, 14, 16, 18, 20, 22, 24], 5])
})

test('i numeri di CL-43 e CL-44: chi preferisce ogni reparto, che per lui pesa quattro volte tanto, e ottanta per chi cerca tecnologia', () => {
  const NAMES = { student: 'studenti', worker: 'lavoratori', family: 'famiglie', senior: 'clienti anziani', wealthy: 'alto potere di spesa', visitor: 'visitatori occasionali', techFan: 'appassionati di tecnologia' } as Record<string, string>
  const inChapter: Record<string, string> = {
    'Banco frigo': 'clienti anziani', Bevande: 'studenti, lavoratori, visitatori occasionali', 'Forno e dolci': 'studenti, lavoratori, clienti anziani', Dispensa: 'clienti anziani',
    Verdura: 'clienti anziani', Frutta: 'clienti anziani, alto potere di spesa', 'Snack e dolci': 'studenti, visitatori occasionali', 'Carne e pesce': 'alto potere di spesa',
    Gastronomia: 'lavoratori, alto potere di spesa', Moda: 'visitatori occasionali', 'Cartoleria e libri': 'visitatori occasionali', Giocattoli: 'visitatori occasionali',
    Elettronica: 'appassionati di tecnologia', Elettrodomestici: 'appassionati di tecnologia',
  }
  assert.deepEqual(Object.fromEntries(catalog.DEPARTMENTS.flatMap(({ id }) => {
    const who = catalog.PREFERRED[id]
    return who ? [[catalog.nameOf(id).it, who.map((profile) => NAMES[profile]).join(', ')]] : []
  })), inChapter)
  assert.deepEqual(catalog.PREFERENCE, { times: 4, techFan: 80 })
})

test('i numeri di CL-41, CL-42, CL-46, CL-48, CL-49 e CL-145: quanto è lunga una lista, che cosa ci va, quanto importa e con quanti soldi', () => {
  assert.deepEqual([catalog.FIRST_DAYS, catalog.LIST_LENGTH], [7, { least: 400, each: 1_500, few: 12 }])
  assert.deepEqual(catalog.BIG_SHOP, { items: [14, 24], weekday: 1, weekend: 3, outOf: 5 })
  assert.deepEqual(catalog.USUAL_LIST, { fromShelves: 85, outOf: 100 })
  assert.deepEqual(catalog.MATTERS, { essential: 20, normal: 45, optional: 35 })
  assert.equal(catalog.BUDGET_OVER_LIST, 1_100)
  assert.deepEqual(catalog.COMES_ANYWAY, { oneIn: 2, remembers: 28 })
})

test('i numeri di CL-47: quanti pezzi secondo il prezzo; di Bevande e di Forno e dolci il doppio, tranne due torte', () => {
  const chances = (price: number): readonly number[] => catalog.PIECES.find(({ below }) => price < below)!.units
  assert.deepEqual([1, 299].map(chances), [[45, 35, 15, 5], [45, 35, 15, 5]])
  assert.deepEqual([300, 1_500].map(chances), [[85, 15], [85, 15]])
  assert.deepEqual([1_501, 90_000].map(chances), [[100], [100]])
  const { times, departments, except } = catalog.MORE_PIECES
  assert.deepEqual([times, departments.map((id) => catalog.nameOf(id).it), except.map((id) => catalog.nameOf(id).it)], [2, ['Bevande', 'Forno e dolci'], ['Crostata', 'Torta di mele']])
})

test('i numeri di CL-65: quattro pezzi in mano, dodici in un cestino', () => {
  assert.deepEqual(catalog.CARRIES, { hand: 4, basket: 12 })
})

test('i numeri di CL-21 e CL-132: i due reparti della tecnologia; le visite di sette giorni, le date di ventotto e gli ultimi sei prodotti', () => {
  assert.deepEqual(catalog.TECH_DEPARTMENTS.map((id) => catalog.nameOf(id).it), ['Elettronica', 'Elettrodomestici'])
  assert.deepEqual([catalog.VISITS_KEPT, catalog.REMEMBERED], [7, { days: 28, products: 6 }])
})
