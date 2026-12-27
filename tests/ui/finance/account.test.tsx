// Il giorno che «Conto» si ricorda (capitolo 8, SC-86). Com'è la pagina lo guarda account.game.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dayToKeep } from '@/ui/finance/account'

const DAY = 1_440_000

test('SC-86: tornati con › al giorno di adesso si guarda «oggi»: passata la mezzanotte è già il conto nuovo, mentre un giorno scelto resta quello', () => {
  // le 23:59 del decimo giorno, e un minuto dopo
  const before = 10 * DAY - 1_000, after = 10 * DAY
  assert.deepEqual([dayToKeep(9, before), dayToKeep(10, before)], [9, null])
  assert.deepEqual([dayToKeep(10, after), dayToKeep(11, after)], [10, null])
})
