import { headers } from 'next/headers'
import { getAccounts } from '@/server'
import { EntryScreen } from '@/ui'

// La pagina del gioco: registrazione, accesso, menu e negozio si aprono tutti qui, senza cambiare indirizzo. Si prepara a ogni richiesta,
// perché dipende da chi è collegato: così i suoi script portano anche il codice della regola sui contenuti (src/proxy.ts).
export default async function Home() {
  return <EntryScreen player={await getAccounts().playerIn(await headers())} />
}
