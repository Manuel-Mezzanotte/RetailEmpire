// Ciò che si sceglie con un comando si vede subito, e quello di prima non torna nemmeno per un istante: la risposta arriva prima della pagina.
// Lo usano i colori dell'insegna e la scorta di un prodotto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answered, stillWanted, type Wanted } from '@/ui/game/wanted'

const same = (one: string, other: string): boolean => one === other
/** Ciò che si legge, se la pagina dice `now`. */
const shown = (wanted: Wanted<string> | null, now: string): string => stillWanted(wanted, now, same)?.value ?? now

test('una scelta si legge dal clic finché la pagina non la dice anche lei; rifiutata, torna subito ciò che c’era', () => {
  const blue: Wanted<string> = { value: 'blu', taken: false }, taken = answered(blue, blue, true)
  assert.deepEqual([shown(blue, 'verde'), shown(taken, 'verde'), shown(taken, 'blu'), stillWanted(taken, 'blu', same)], ['blu', 'blu', 'blu', null])
  assert.equal(answered(blue, blue, false), null)
})

test('due scelte di fila: la risposta alla prima non tocca la seconda', () => {
  const blue: Wanted<string> = { value: 'blu', taken: false }, violet: Wanted<string> = { value: 'viola', taken: false }
  assert.deepEqual([answered(violet, blue, true), answered(violet, blue, false)], [violet, violet])
  // la pagina dice ancora la prima
  assert.equal(shown(answered(violet, violet, true), 'blu'), 'viola')
})
