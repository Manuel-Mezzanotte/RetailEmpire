import 'server-only'
import { createDatabase, type Database } from './create'

// in sviluppo Next ricarica i moduli: il collegamento resta uno solo
const kept = globalThis as typeof globalThis & { retailEmpireDatabase?: Database }

/** Il database del sito. Si collega solo alla prima richiesta: durante la costruzione non ce n'è nessuno. */
export function getDatabase(): Database {
  if (kept.retailEmpireDatabase) return kept.retailEmpireDatabase
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('Manca DATABASE_URL: npm run setup')
  kept.retailEmpireDatabase = createDatabase(connectionString, 10)
  return kept.retailEmpireDatabase
}
