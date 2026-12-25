// Quale lingua si vede. Che cambi subito, senza ricaricare, lo guarda parts.game.ts nel browser.
import assert from 'node:assert/strict'
import test from 'node:test'
import { languageOf } from '@/ui/language'

test('la lingua: chi non ha scelto vede l’italiano se il suo browser è in italiano, altrimenti l’inglese', () => {
  for (const browser of ['it', 'it-IT', 'it-CH', 'IT-it']) assert.equal(languageOf(null, browser), 'it', browser)
  // «ita» e «itl» non sono l'italiano di un browser: il primo pezzo del codice deve essere proprio «it»
  for (const browser of ['en-US', 'en', 'de-DE', 'fr', 'itl', 'en-IT', '']) assert.equal(languageOf(null, browser), 'en', browser)
})

test('la lingua: la scelta vince sul browser, e una scelta rovinata non conta', () => {
  assert.equal(languageOf('en', 'it-IT'), 'en')
  assert.equal(languageOf('it', 'en-US'), 'it')
  assert.equal(languageOf('fr', 'it-IT'), 'it')
  assert.equal(languageOf('', 'de-DE'), 'en')
})
