// La porta del sito: account, salvataggi, database. Il sito non sa giocare e non usa mai le regole (docs/TECNICA.md, 3).
import 'server-only'

export { getDatabase } from './db/client'
export type { Database } from './db/create'
export { healthResponse } from './health'
