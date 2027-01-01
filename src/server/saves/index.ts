import 'server-only'
import { getAccounts } from '../account'
import { getDatabase } from '../db/client'
import { createSaves, type Saves } from './saves'

// Uno solo per tutto il sito, come gli account: i conti di chi scrive troppo stanno in memoria.
const kept = globalThis as typeof globalThis & { retailEmpireSaves?: Saves }

export function getSaves(): Saves {
  return kept.retailEmpireSaves ??= createSaves({ database: getDatabase(), accounts: getAccounts(), build: process.env.NEXT_PUBLIC_BUILD })
}
