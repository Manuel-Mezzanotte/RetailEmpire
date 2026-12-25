// Il collegamento che usa il sito. Le altre prove del database ne aprono uno con uno schema loro (tests/setup/database.ts), e le
// opzioni di quello sono scritte a parte: se questo dimenticasse l'ora di Greenwich, da lì non si vedrebbe.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import pg from 'pg'
import { createDatabase } from '../../src/server/db/create'
import { testDatabaseUrl } from '../setup/database'

test('salvataggi, 10: anche il collegamento del sito lavora in UTC, con il database sull’ora di Roma', async () => {
  const connectionString = testDatabaseUrl()
  const plain = new pg.Client({ connectionString })
  await plain.connect()
  try {
    assert.deepEqual((await plain.query("SELECT current_setting('TimeZone') AS zone")).rows, [{ zone: 'Europe/Rome' }], 'con il database già in UTC questa prova non proverebbe niente')
  } finally {
    await plain.end()
  }
  const db = createDatabase(connectionString, 1)
  try {
    // d'estate Roma è avanti di due ore: è lì che una data si sposterebbe di più
    assert.deepEqual(await db.$queryRaw`SELECT current_setting('TimeZone') AS zone, ${new Date('2026-07-01T10:00:00.000Z')}::timestamptz::text AS written`, [
      { zone: 'UTC', written: '2026-07-01 10:00:00+00' },
    ])
  } finally {
    await db.$disconnect()
  }
})
