import { headers } from 'next/headers'
import { getAccounts } from '@/server'
import { EntryPage } from './entry-page'

/** `/dev/entry`: la pagina del gioco com'è a `/`, con le miniature finte e la mappa piatta al posto del negozio 3D. Con `?slow` il caricamento dura tre secondi. */
export default async function Page({ searchParams }: { searchParams: Promise<{ slow?: string }> }) {
  // prima la richiesta, come a `/`
  const request = await headers()
  return <EntryPage player={await getAccounts().playerIn(request)} slow={(await searchParams).slow !== undefined} />
}
