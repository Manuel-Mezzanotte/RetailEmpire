import { headers } from 'next/headers'
import { getAccounts } from '@/server'
import { EntryScreen } from '@/ui'

// La pagina del gioco: registrazione, accesso, menu e negozio si aprono tutti qui, senza cambiare indirizzo. Si prepara a ogni richiesta,
// perché dipende da chi è collegato: così i suoi script portano anche il codice della regola sui contenuti (src/proxy.ts).
export default async function Home() {
  // prima la richiesta: mentre si costruisce il gioco non ce n'è una, e Next si ferma qui. Il segreto e il database ci sono solo a sito acceso
  const request = await headers()
  return <EntryScreen player={await getAccounts().playerIn(request)} />
}
