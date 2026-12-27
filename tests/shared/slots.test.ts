// Ciò che si legge su uno slot: il nome di una copia fatta a mano (PA-92) e il giorno.
import assert from 'node:assert/strict'
import test from 'node:test'
import { dayOf, tidyCopyName } from '@/shared/slots'

test('PA-92: il nome di una copia ha fino a 30 caratteri, di qualunque lingua; gli spazi attorno e ciò che non si vede non contano', () => {
  assert.equal(tidyCopyName('Prima del nuovo piano'), 'Prima del nuovo piano')
  assert.equal(tidyCopyName('x'.repeat(31)), 'x'.repeat(30))
  // le virgolette curve restano: non vanno sull'insegna
  assert.equal(tidyCopyName('\u00a0L’estate \u200b2026\n'), 'L’estate 2026')
  assert.equal(tidyCopyName('Перед ремонтом 🏗'), 'Перед ремонтом 🏗')
  for (const none of ['', '   ', '\u200b\n']) assert.equal(tidyCopyName(none), '')
  // tagliando non resta uno spazio in fondo, né mezza emoji: il database non la saprebbe scrivere
  assert.equal(tidyCopyName(`${'x'.repeat(29)} dopo`), 'x'.repeat(29))
  assert.equal(tidyCopyName(`${'x'.repeat(29)}🏗`), 'x'.repeat(29))
  // un accento scritto a parte si unisce alla sua lettera, e poi si conta
  assert.equal(tidyCopyName('e\u0300'.repeat(30)), 'è'.repeat(30))
})

test('PA-49: il primo giorno va da mezzanotte a mezzanotte, e un minuto sono 1.000', () => {
  for (const [now, day] of [[0, 1], [420_000, 1], [1_439_999, 1], [1_440_000, 2], [16_290_000, 12], [48_420_000, 34]] as const) assert.equal(dayOf(now), day, `${now}`)
})
