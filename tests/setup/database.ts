// Il database delle prove del server: ogni prova ha uno schema tutto suo, con tutte le migrazioni, cancellato alla fine.
// Così girano insieme e non toccano mai la partita di chi sviluppa (docs/TECNICA.md, 17). Da AI Giants.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import pg from 'pg'
import { createDatabase, type Database } from '../../src/server/db/create'

const MIGRATIONS = path.resolve(import.meta.dirname, '../../prisma/migrations')

/** Le migrazioni, in ordine: la cartella comincia con la data. */
const migrations = () =>
  readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(MIGRATIONS, entry.name, 'migration.sql'))
    .sort()

export function testDatabaseUrl(value = process.env.TEST_DATABASE_URL): string {
  assert.ok(value, 'manca TEST_DATABASE_URL: npm run setup')
  // un indirizzo scritto male non si mostra: dentro può esserci una password
  assert.ok(URL.canParse(value), 'TEST_DATABASE_URL non è un indirizzo valido')
  // le prove creano e cancellano schemi: solo su questo computer, e solo nel database che si chiama così
  const { hostname, pathname } = new URL(value)
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(hostname) && pathname === '/retail_empire_test', 'le prove del server girano solo nel database retail_empire_test di questo computer')
  return value
}

export async function withDatabase(name: string, run: (db: Database, schema: string) => Promise<void>): Promise<void> {
  const connectionString = testDatabaseUrl()
  const schema = `test_${name}_${randomUUID().replaceAll('-', '').slice(0, 12)}`
  const admin = new pg.Client({ connectionString })
  await admin.connect()
  try {
    await admin.query(`CREATE SCHEMA "${schema}"`)
    await admin.query(`SET search_path TO "${schema}"`)
    for (const file of migrations()) {
      const sql = readFileSync(file, 'utf8')
      assert.doesNotMatch(sql, /"public"\./, `${file}: una tabella con il nome dello schema davanti finirebbe fuori dalla prova`)
      await admin.query(sql)
    }
    const db = createDatabase(connectionString, 3, schema)
    try {
      await run(db, schema)
    } finally {
      await db.$disconnect()
    }
  } finally {
    await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`)
    await admin.end()
  }
}
