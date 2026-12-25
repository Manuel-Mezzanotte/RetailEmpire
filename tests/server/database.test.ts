import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { Database } from '../../src/server/db/create'
import { testDatabaseUrl, withDatabase } from '../setup/database'

const NOW = new Date('2026-12-25T13:00:00.123Z')

const account = (db: Database, username = 'marta') => db.user.create({ data: { name: username, username, email: `${username}@example.com` } })

test('salvataggi, 10: il codice e le migrazioni parlano delle stesse tabelle e delle stesse colonne', async () => {
  await withDatabase('columns', async (db) => {
    // una colonna scritta nello schema ma non in una migrazione farebbe fallire la lettura
    assert.deepEqual(
      await Promise.all([db.user.findMany(), db.session.findMany(), db.account.findMany(), db.verification.findMany(), db.play.findMany(), db.slot.findMany(), db.keptSave.findMany()]),
      [[], [], [], [], [], [], []],
    )
  })
})

// Qui non ci sono i codici degli account (PA-02, PA-03, PA-12): il database ne tiene solo un pezzo, e con il codice nel nome
// `npm run rules:missing` li direbbe già provati.
test('salvataggi, 10: «Marta» e «marta» non possono essere due account', async () => {
  await withDatabase('names', async (db) => {
    await account(db)
    await assert.rejects(db.user.create({ data: { name: 'x', username: 'marta', email: 'altra@example.com' } }), { code: 'P2002' })
    await assert.rejects(db.user.create({ data: { name: 'x', username: 'altra', email: 'marta@example.com' } }), { code: 'P2002' })
    await assert.rejects(db.user.create({ data: { name: 'x', username: 'Marta', email: 'altra@example.com' } }), /user_lowercase_check/)
    await assert.rejects(db.user.create({ data: { name: 'x', username: 'altra', email: 'Marta@example.com' } }), /user_lowercase_check/)
  })
})

test('salvataggi, 10: gli slot sono tre', async () => {
  await withDatabase('slots', async (db) => {
    const { id: userId } = await account(db)
    for (const number of [1, 2, 3]) await db.slot.create({ data: { userId, number } })
    for (const number of [0, 4, -1]) await assert.rejects(db.slot.create({ data: { userId, number } }), /violates check constraint/, String(number))
    // uno slot nuovo è vuoto, e non ricorda niente
    const slot = await db.slot.findUniqueOrThrow({ where: { userId_number: { userId, number: 1 } } })
    assert.deepEqual([slot.save, slot.past, slot.games, slot.revision, slot.file], [null, [], [], 0, null])
  })
})

test('salvataggi, 10: una partita pesa al massimo 3 MB e la sua immagine 40 kB', async () => {
  await withDatabase('weights', async (db) => {
    const { id: userId } = await account(db)
    const where = { userId_number: { userId, number: 1 } }
    await db.slot.create({ data: { userId, number: 1, save: randomUUID(), file: Buffer.alloc(3_145_728), picture: Buffer.alloc(40_960) } })
    await assert.rejects(db.slot.update({ where, data: { file: Buffer.alloc(3_145_729) } }), /violates check constraint/)
    await assert.rejects(db.slot.update({ where, data: { picture: Buffer.alloc(40_961) } }), /violates check constraint/)
    const kept = (bytes: number) => db.keptSave.create({ data: { userId, number: 1, format: 1, summary: {}, file: Buffer.alloc(bytes), keptAt: NOW } })
    await assert.rejects(kept(3_145_729), /violates check constraint/)
    await kept(3_145_728)
  })
})

test('salvataggi, 10: uno slot ha la partita e il suo codice, o nessuno dei due', async () => {
  await withDatabase('pairs', async (db) => {
    const { id: userId } = await account(db)
    await assert.rejects(db.slot.create({ data: { userId, number: 1, save: randomUUID() } }), /violates check constraint/)
    await assert.rejects(db.slot.create({ data: { userId, number: 1, file: Buffer.from('x') } }), /violates check constraint/)
    await db.slot.create({ data: { userId, number: 1, save: randomUUID(), file: Buffer.from('x') } })
  })
})

test('salvataggi, 10: la partita, già compressa, non si ricomprime, e le righe vecchie si puliscono presto', async () => {
  await withDatabase('storage', async (db, schema) => {
    const stored = await db.$queryRaw`SELECT c.relname, a.attstorage::text FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = ${schema}::regnamespace AND c.relkind = 'r' AND a.attname = 'file' ORDER BY 1`
    assert.deepEqual(stored, [{ relname: 'KeptSave', attstorage: 'e' }, { relname: 'Slot', attstorage: 'e' }])
    const cleaned = await db.$queryRaw`SELECT t.reloptions FROM pg_class c JOIN pg_class t ON t.oid = c.reltoastrelid WHERE c.relnamespace = ${schema}::regnamespace AND c.relname = 'Slot'`
    assert.deepEqual(cleaned, [{ reloptions: ['autovacuum_vacuum_scale_factor=0.05'] }])
  })
})

test('salvataggi, 10: eliminato l’account spariscono accessi, finestra, slot e copie messe da parte, e solo i suoi', async () => {
  await withDatabase('delete', async (db) => {
    for (const username of ['marta', 'luca']) {
      const { id: userId } = await account(db, username)
      await db.session.create({ data: { userId, token: username, expiresAt: NOW } })
      await db.account.create({ data: { userId, accountId: userId, providerId: 'credential' } })
      await db.play.create({ data: { userId, window: randomUUID(), seenAt: NOW } })
      await db.slot.create({ data: { userId, number: 1 } })
      await db.keptSave.create({ data: { userId, number: 1, format: 1, summary: {}, file: Buffer.from('x'), keptAt: NOW } })
    }
    await db.user.delete({ where: { username: 'marta' } })
    assert.deepEqual(await Promise.all([db.user.count(), db.session.count(), db.account.count(), db.play.count(), db.slot.count(), db.keptSave.count()]), [1, 1, 1, 1, 1, 1])
    // nome ed email tornano liberi
    await account(db, 'marta')
  })
})

test('salvataggi, 10: una data scritta torna uguale, e nel database è l’ora di Greenwich', async () => {
  await withDatabase('dates', async (db) => {
    const { id: userId } = await account(db)
    await db.play.create({ data: { userId, window: randomUUID(), seenAt: NOW } })
    assert.equal((await db.play.findUniqueOrThrow({ where: { userId } })).seenAt.toISOString(), '2026-12-25T13:00:00.123Z')
    assert.deepEqual(await db.$queryRaw`SELECT current_setting('TimeZone') AS zone, "seenAt"::text AS written, "seenAt" = ${NOW} AS same FROM "Play"`, [{ zone: 'UTC', written: '2026-12-25 13:00:00.123+00', same: true }])
  })
})

test('TECNICA 17: le prove non girano mai su un altro database', () => {
  assert.throws(() => testDatabaseUrl('postgresql://a:b@127.0.0.1:55439/retail_empire'), /solo nel database retail_empire_test/)
  assert.throws(() => testDatabaseUrl('postgresql://a:b@postgres:5432/retail_empire_test'), /solo nel database retail_empire_test/)
  assert.throws(() => testDatabaseUrl(''), /npm run setup/)
  // un indirizzo sbagliato non finisce nel messaggio: dentro può esserci una password
  assert.throws(() => testDatabaseUrl('segreto'), (error: Error) => !error.message.includes('segreto'))
})
