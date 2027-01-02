import assert from 'node:assert/strict'
import test from 'node:test'
import { bars, format, plural, type Format } from '@/text'
import { thePercent } from '@/text/format'

/** Ciò che si legge: lo spazio che non va a capo è scritto come uno spazio normale, e ciò che tiene insieme il meno e l'euro non si vede. */
const read = (text: string): string => text.replaceAll('\u00a0', ' ').replaceAll('\u2060', '')
const both = (write: (how: Format) => string): [string, string] => [read(write(format.it)), read(write(format.en))]

test('SC-186: la tabella, riga per riga, in italiano e in inglese', () => {
  assert.deepEqual(both((how) => how.money(125_050)), ['1.250,50 €', '€1,250.50'])
  assert.deepEqual(both((how) => how.money(60_000)), ['600 €', '€600'])
  assert.deepEqual(both((how) => how.fullMoney(60_000)), ['600,00 €', '€600.00'])
  assert.deepEqual(both((how) => how.hour(18 * 60_000)), ['18:00', '18:00'])
  assert.deepEqual(both((how) => how.duration(45_000)), ['45 minuti', '45 minutes'])
  assert.deepEqual(both((how) => how.duration(60_000)), ['1 ora', '1 hour'])
  assert.deepEqual(both((how) => how.duration(120_000)), ['2 ore', '2 hours'])
  assert.deepEqual(both((how) => how.duration(90_000)), ['1 ora e 30 minuti', '1 hour 30 minutes'])
  assert.deepEqual(both((how) => how.percent(875)), ['87,5%', '87.5%'])
})

test('SC-186: importi piccoli, grandi, a zero e sotto zero', () => {
  assert.deepEqual(both((how) => how.money(1)), ['0,01 €', '€0.01'])
  assert.deepEqual(both((how) => how.money(505)), ['5,05 €', '€5.05'])
  assert.deepEqual(both((how) => how.money(590)), ['5,90 €', '€5.90'])
  assert.deepEqual(both((how) => how.money(0)), ['0 €', '€0'])
  assert.deepEqual(both((how) => how.fullMoney(0)), ['0,00 €', '€0.00'])
  assert.deepEqual(both((how) => how.money(99_999)), ['999,99 €', '€999.99'])
  assert.deepEqual(both((how) => how.money(100_000)), ['1.000 €', '€1,000'])
  assert.deepEqual(both((how) => how.money(123_456_789)), ['1.234.567,89 €', '€1,234,567.89'])
  // il segno è quello dei capitoli: «il saldo diventa −4,40 €»
  assert.deepEqual(both((how) => how.money(-440)), ['−4,40 €', '−€4.40'])
  assert.deepEqual(both((how) => how.fullMoney(-9_000)), ['−90,00 €', '−€90.00'])
})

test('un importo sotto zero non va mai a capo dopo il meno: la cifra da sola si leggerebbe sopra zero', () => {
  assert.deepEqual([format.it.money(-440), format.en.money(-440)], ['−4,40\u00a0€', '−\u2060€4.40'])
  assert.deepEqual([format.it.fullMoney(-9_000), format.en.fullMoney(-9_000)], ['−90,00\u00a0€', '−\u2060€90.00'])
})

test('SC-186: un incasso ha il più davanti e sempre i centesimi', () => {
  assert.deepEqual(both((how) => how.income(1_300)), ['+13,00 €', '+€13.00'])
})

test('SC-186: anche il più lungo dei prezzi sta nei dodici posti di un cartellino', () => {
  const [italian, english] = both((how) => how.fullMoney(1_099_000))
  assert.deepEqual([italian, english], ['10.990,00 €', '€10,990.00'])
  assert.ok(italian.length <= 12 && english.length <= 12)
})

test('SC-186: quante cose sono, con il segno fra le migliaia', () => {
  assert.deepEqual(both((how) => how.count(1_500)), ['1.500', '1,500'])
  assert.deepEqual(both((how) => how.count(999)), ['999', '999'])
  assert.deepEqual(both((how) => how.count(0)), ['0', '0'])
  assert.deepEqual(both((how) => how.count(-3)), ['−3', '−3'])
})

test('SC-186: una parte di un tutto, un ripiano, le caselle di un arredo', () => {
  assert.deepEqual(both((how) => how.outOf(1, 2)), ['1 / 2', '1 / 2'])
  assert.deepEqual(both((how) => how.outOf(1_450, 2_000)), ['1.450 / 2.000', '1,450 / 2,000'])
  assert.deepEqual(both((how) => how.filled(14, 20)), ['14/20', '14/20'])
  assert.deepEqual(both((how) => how.filled(0, 1_200)), ['0/1.200', '0/1,200'])
  assert.deepEqual(both((how) => how.measures(2, 1)), ['2 × 1', '2 × 1'])
})

test('SC-186: l’ora è quella del giorno, e il minuto cominciato non è ancora passato', () => {
  assert.equal(format.it.hour(0), '00:00')
  assert.equal(format.it.hour(48_204_000), '11:24')               // l'esempio di formati.md, 7: il giorno 34
  assert.equal(format.it.hour(48_204_999), '11:24')
  assert.equal(format.it.hour(34 * 1_440_000 - 1), '23:59')
  assert.equal(format.it.hour(34 * 1_440_000), '00:00')
  assert.equal(format.it.clock(480), '08:00')
  assert.equal(format.it.clock(1_170), '19:30')
  assert.equal(format.it.clock(1_440), '24:00')                   // la fine di una fascia, PA-58
})

test('SC-186: una durata non è mai zero finché manca qualcosa', () => {
  assert.deepEqual(both((how) => how.duration(1)), ['1 minuto', '1 minute'])
  assert.deepEqual(both((how) => how.duration(1_000)), ['1 minuto', '1 minute'])
  assert.deepEqual(both((how) => how.duration(1_001)), ['2 minuti', '2 minutes'])
  assert.deepEqual(both((how) => how.duration(59_000)), ['59 minuti', '59 minutes'])
  assert.deepEqual(both((how) => how.duration(59_001)), ['1 ora', '1 hour'])
  assert.deepEqual(both((how) => how.duration(60_001)), ['1 ora e 1 minuto', '1 hour 1 minute'])
  assert.deepEqual(both((how) => how.duration(119_001)), ['2 ore', '2 hours'])
  assert.deepEqual(both((how) => how.duration(26 * 60_000 + 5_000)), ['26 ore e 5 minuti', '26 hours 5 minutes'])
  // la durata più l'ora che si legge dà sempre l'ora d'arrivo: alle 08:00 e mezzo minuto mancano ancora 2 ore alle 10:00
  assert.equal(read(format.it.duration(600_000 - 480_500)), '2 ore')
})

test('SC-186: una percentuale tonda non ha decimali', () => {
  assert.deepEqual(both((how) => how.percent(870)), ['87%', '87%'])
  assert.deepEqual(both((how) => how.percent(1_000)), ['100%', '100%'])
  assert.deepEqual(both((how) => how.percent(5)), ['0,5%', '0.5%'])
  assert.deepEqual(both((how) => how.percent(0)), ['0%', '0%'])
  assert.deepEqual(both((how) => how.percent(-25)), ['−2,5%', '−2.5%'])
  // di quanto cambia: il segno c'è sempre
  assert.deepEqual([300, -250, 125, 0].map((perMille) => both((how) => how.percentChange(perMille))), [['+30%', '+30%'], ['−25%', '−25%'], ['+12,5%', '+12.5%'], ['0%', '0%']])
})

test('SC-186: fra una cifra e la sua unità non si va mai a capo', () => {
  const written = [format.it, format.en].flatMap((how) => [how.money(125_050), how.fullMoney(60_000), how.income(1_300), how.duration(120_000), how.duration(15_000), how.outOf(1_450, 2_000), how.measures(2, 1)])
  for (const text of written) assert.doesNotMatch(text, / /, `in «${text}» c'è uno spazio normale`)
  // in una durata lunga si può andare a capo solo fra le ore e i minuti
  assert.deepEqual([format.it.duration(90_000).split(' '), format.en.duration(90_000).split(' ')], [['1\u00a0ora', 'e', '30\u00a0minuti'], ['1\u00a0hour', '30\u00a0minutes']])
})

test('SC-35: accanto al puntatore «4 su 30» non va mai a capo a metà: ci va il nome, che ha gli spazi normali', () => {
  const shelf = { product: 'fresh-milk', units: 4, holds: 30 }
  assert.deepEqual([bars.it.pointer.words.onShelf(shelf), bars.en.pointer.words.onShelf(shelf)], ['Latte fresco 4\u00a0su\u00a030', 'Fresh milk 4\u00a0of\u00a030'])
})

test('i giorni della settimana: il giorno 1 è lunedì, e gli esempi del capitolo 1 tornano', () => {
  const days = [1, 8, 4, 12, 28, 34].map((day) => format.it.weekday(day))
  assert.deepEqual(days, ['lunedì', 'lunedì', 'giovedì', 'venerdì', 'domenica', 'sabato'])
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((day) => format.en.weekday(day)),
    ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
})

test('singolare e plurale: una forma per uno, l’altra per tutto il resto', () => {
  assert.deepEqual([0, 1, 2, 21].map((n) => plural(n, 'collo', 'colli')), ['colli', 'collo', 'colli', 'colli'])
})

test('una percentuale dentro una frase italiana ha l’articolo che si legge: lo zero, l’uno, l’otto, l’undici e gli ottanta', () => {
  assert.deepEqual([0, 1, 5, 8, 10, 11, 18, 79, 80, 88, 89, 90, 100].map(thePercent), ['lo 0%', 'l’1%', 'il 5%', 'l’8%', 'il 10%', 'l’11%', 'il 18%', 'il 79%', 'l’80%', 'l’88%', 'l’89%', 'il 90%', 'il 100%'])
})
