import 'server-only'
import { getDatabase } from '../db/client'
import { type Accounts, createAccounts } from './accounts'
import { readSettings } from './settings'

// Uno solo per tutto il sito, come il collegamento al database: i tentativi sbagliati e la fila delle password stanno in memoria, e Next
// mette ogni indirizzo in un pacchetto suo. In sviluppo, chi cambia un file di questa cartella riaccende il sito.
const kept = globalThis as typeof globalThis & { retailEmpireAccounts?: Accounts }

export function getAccounts(): Accounts {
  return kept.retailEmpireAccounts ??= createAccounts({ database: getDatabase(), settings: readSettings(process.env) })
}
