import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

export type Database = PrismaClient

/**
 * Il collegamento al database. Le sessioni lavorano sempre in UTC: con un altro fuso Prisma sposta le date di una o due ore
 * (docs/tecnica/salvataggi.md, 10). `schema` serve alle prove, che ne usano uno a testa.
 * Questo file non è riservato al server di Next: lo usano anche i comandi e le prove.
 */
export function createDatabase(connectionString: string, max = 5, schema?: string): Database {
  if (schema && !/^[a-z_][a-z0-9_]{0,62}$/.test(schema)) throw new Error('Schema non valido')
  const adapter = new PrismaPg(
    { connectionString, connectionTimeoutMillis: 5_000, max, options: schema ? `-c TimeZone=UTC -c search_path=${schema}` : '-c TimeZone=UTC' },
    schema ? { schema } : undefined,
  )
  return new PrismaClient({ adapter })
}
