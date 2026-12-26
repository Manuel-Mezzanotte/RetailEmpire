// Quando si allunga l'accesso (PA-09; docs/tecnica/salvataggi.md, 7): i trenta giorni partono dall'ultimo uso, e si riscrivono una volta all'ora.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withDatabase } from '../setup/database'
import { somebody } from './somebody'
import { siteWith, Visitor } from './visitor'

const MINUTE = 60_000, MONTH = 30 * 24 * 60 * MINUTE

test('PA-09: i trenta giorni si riscrivono dopo un’ora, non una volta al giorno: chi gioca tutte le sere non perde mai l’accesso', async () => {
  await withDatabase('lastuse', async (db) => {
    const { accounts } = siteWith(db), home = new Visitor(accounts)
    await home.signUp(somebody())
    /** Un uso, tanti minuti dopo l'ultima volta che i trenta giorni sono stati scritti. Restituisce quanti minuti mancano ai trenta giorni interi. */
    const useAfter = async (minutes: number): Promise<number> => {
      await db.session.updateMany({ data: { expiresAt: new Date(Date.now() + MONTH - minutes * MINUTE) } })
      assert.equal((await home.send('GET /api/session')).status, 200)
      return Math.round((MONTH - ((await db.session.findFirstOrThrow()).expiresAt.getTime() - Date.now())) / MINUTE)
    }
    assert.equal(await useAfter(59), 59, 'entro l’ora non si scrive niente')
    assert.equal(await useAfter(61), 0)
    assert.equal(await useAfter(24 * 60 - 1), 0)
    // l'ultimo minuto dei trenta giorni vale ancora
    assert.equal(await useAfter(30 * 24 * 60 - 1), 0)
  })
})
