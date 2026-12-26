import { headers } from 'next/headers'
import { getAccounts } from '@/server'
import { EntryPage } from './entry-page'

/** `/dev/entry`: la pagina del gioco com'è a `/`, con le miniature finte e la mappa piatta al posto del negozio 3D. */
export default async function Page() {
  // prima la richiesta, come a `/`
  const request = await headers()
  return <EntryPage player={await getAccounts().playerIn(request)} />
}
