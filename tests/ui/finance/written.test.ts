// Come si legge un prezzo scritto a mano nella pagina «Prezzi» (capitolo 8, SC-82). Quanto può valere lo dicono le regole (SO-04), non lui.
import assert from 'node:assert/strict'
import test from 'node:test'
import { format } from '@/text'
import { centsOf, less, more } from '@/ui/finance/written'

test('un prezzo si può scrivere con la virgola o con il punto, con un decimale solo, senza, o con l’euro', () => {
  const wanted = { '1,60': 160, '1.60': 160, '1,6': 160, '1,06': 106, '2': 200, '2,': 200, ',5': 50, '0,01': 1, ' 12,00 € ': 1_200, '€3.20': 320, '0': 0 }
  for (const [written, cents] of Object.entries(wanted)) assert.equal(centsOf(written), cents, written)
})

test('ciò che non è un prezzo non ne diventa uno: resta quello di prima', () => {
  for (const written of ['', ' ', '€', ',', '.', 'due', '-1', '−1,00', '1,605', '1.250', '1,2,3', '1e3', '9999999', 'NaN']) assert.equal(centsOf(written), null, written)
})

test('un prezzo com’è scritto dal gioco si rilegge uguale, nelle due lingue', () => {
  for (const language of ['it', 'en'] as const) for (const cents of [1, 10, 99, 100, 105, 160, 2_430, 99_999]) assert.equal(centsOf(format[language].fullMoney(cents)), cents, language)
})

test('con «+» e «−» un prezzo cambia di 5 centesimi sotto 1 €, di 10 fino a 20 €, di 1 € oltre; e uno rimette ciò che ha tolto l’altro', () => {
  for (const [from, to] of [[90, 95], [95, 100], [100, 110], [1_990, 2_000], [2_000, 2_100], [2_100, 2_200]]) {
    assert.deepEqual([more(from), less(to)], [to, from], `da ${from} a ${to}`)
  }
  // un prezzo che non è tondo resta com'è nelle ultime cifre; e sotto un centesimo non si va
  assert.deepEqual([more(163), less(163), more(2_050), less(2_050)], [173, 153, 2_150, 1_950])
  assert.deepEqual([less(5), less(3), less(1)], [1, 1, 1])
})
