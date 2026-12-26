// La pagina di una cassa nel negozio finto (SC-59), da quando non c'è nessuno alla cassa al primo scontrino. Qui non c'è una pagina: solo i numeri
// che la scheda legge.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lot } from '@/shared/basics'
import type { CheckoutPage } from '@/shared/pages/checkout'
import { FakeShop, readPage } from '@/stand-in/rules'
import { GAME } from '../catalog/fake-wire'

const MINUTE = 1000

test('SC-59: la scheda di una cassa segue la fila: quanti sono, da quanto aspetta il primo, chi serve, e gli scontrini di oggi', () => {
  const shop = new FakeShop(GAME), { id } = shop.piece(shop.checkout).look
  const read = (): CheckoutPage => {
    const page = readPage(shop, { page: 'furniture', of: id })
    assert.equal(page?.page, 'checkout')
    return page as CheckoutPage
  }
  const { says, serves, waiting, waited, receipts, can } = read()
  assert.deepEqual({ says, serves, waiting, waited, receipts, serve: can.serve }, { says: { code: 'nothing.missing' }, serves: 'here', waiting: 0, waited: null, receipts: 0, serve: { code: 'impossible' } })
  // lo si manda altrove, e intanto arriva la fila. Nel negozio finto dopo un po' torna da sé: glielo si richiede ogni minuto
  const away = (): void => assert.ok(shop.apply({ do: 'owner.go', to: lot(18, 6) }).ok)
  for (let minutes = 0; shop.line.length < 2 && minutes < 600; minutes++) {
    away()
    shop.advance(shop.now + MINUTE)
  }
  away()
  const alone = read()
  assert.deepEqual([alone.says, alone.serves, alone.waiting, alone.can.serve], [{ code: 'checkout.unserved', waiting: shop.line.length }, null, shop.line.length, null])
  assert.ok(alone.waited !== null && alone.waited >= MINUTE && alone.waited % MINUTE === 0, String(alone.waited))
  // «Servi»: ci sta andando, poi c'è, e uno alla volta pagano
  assert.ok(shop.apply({ do: 'owner.work', work: { kind: 'serve', station: id } }).ok)
  assert.deepEqual([read().serves, read().can.serve, read().says], ['going', { code: 'impossible' }, { code: 'nothing.missing' }])
  const seen = new Set<string | null>()
  for (let steps = 0; read().receipts === 0 && steps < 2_000; steps++) {
    shop.advance(shop.now + 100)
    seen.add(read().serves)
  }
  assert.deepEqual([[...seen], read().receipts], [['going', 'here'], 1])
})
