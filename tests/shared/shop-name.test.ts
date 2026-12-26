// Il nome del negozio (docs/progetto/1-partita.md, PA-19). I caratteri sono riscritti a mano dalla sua tabella.
import assert from 'node:assert/strict'
import test from 'node:test'
import { shopNameProblem, shownOnSign, tidyShopName } from '@/shared/shop-name'

const ACCENTED = 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿß'
const READY = `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz${ACCENTED}0123456789'&.-`
/** Che cosa non va in ciò che si è scritto nella casella. */
const problem = (typed: string) => shopNameProblem(tidyShopName(typed))

test('PA-19: il nome ha da 2 a 24 caratteri, gli spazi attorno non contano, e almeno uno è una lettera o una cifra', () => {
  for (const right of ['Io', '24', 'è1', ' Via Roma ', "Mercato di Sant'Anna", 'Supermercato Castagnetti', 'x'.repeat(24), 'A&O', '... 7', '- à -']) assert.equal(problem(right), null, right)
  assert.equal(problem(''), 'empty')
  assert.equal(problem('    '), 'empty')
  assert.equal(problem('a'), 'short')
  assert.equal(problem(' a '), 'short')
  assert.equal(problem('x'.repeat(25)), 'long')
  for (const wrong of ['--', '&.', "'' ..", "' &.- ' &.- ' &.- '"]) assert.equal(problem(wrong), 'noLetters', wrong)
})

test('PA-19: vanno bene i 124 caratteri della tabella e lo spazio, e nessun altro', () => {
  assert.equal(new Set(READY).size, 124)
  for (const sign of READY) assert.equal(problem(`ab${sign}`), null, sign)
  // tutti gli altri segni con cui si scrive una lingua; quelli che non si vedono si tolgono, e gli spazi diventano uno spazio
  let refused = 0
  for (let code = 0x21; code < 0x3100; code++) {
    const sign = String.fromCodePoint(code)
    if (`${READY}‘’`.includes(sign) || /[\s\p{C}\p{M}]/u.test(sign) || sign.normalize('NFC') !== sign) continue
    assert.deepEqual(problem(`ab${sign}`), { strange: [sign] }, `U+${code.toString(16)}`)
    refused++
  }
  assert.ok(refused > 8_000)
})

test('PA-19: si leggono i caratteri che non vanno, ognuno una volta, e contano prima della lunghezza', () => {
  assert.deepEqual(problem('@'), { strange: ['@'] })
  assert.deepEqual(problem('Roma! @Roma@ #1!'), { strange: ['!', '@', '#'] })
  assert.deepEqual(problem(`${'x'.repeat(30)}€`), { strange: ['€'] })
  // un'emoji con il suo colore, o una lettera con un accento che nella tabella non c'è, è un carattere solo
  assert.deepEqual(problem('Io ❤️ te 👍🏽'), { strange: ['❤️', '👍', '🏽'] })
  assert.deepEqual(problem('x\u0302y'), { strange: ['x\u0302'] })
})

test('PA-19: l’apostrofo curvo diventa dritto, e ciò che non si vede se ne va', () => {
  assert.equal(tidyShopName('  Mercato di Sant’Anna '), "Mercato di Sant'Anna")
  assert.equal(tidyShopName('‘O sole'), "'O sole")
  // una «è» scritta come «e» più accento, uno spazio che non va a capo, uno spazio largo zero, un trattino invisibile
  assert.equal(tidyShopName('Caffe\u0300\u00a0Ro\u200bma\u00ad\n'), 'Caffè Roma')
  assert.equal(problem('\u200b\u200b'), 'empty')
})

test('SC-22: mentre si scrive, sull’insegna si vede ciò che ci può stare', () => {
  assert.equal(shownOnSign('Via Roma'), 'Via Roma')
  assert.equal(shownOnSign('Ro@m❤️a'), 'Roma')
  assert.equal(shownOnSign('x'.repeat(30)), 'x'.repeat(24))
  assert.equal(shownOnSign('Магазин'), '')
})
