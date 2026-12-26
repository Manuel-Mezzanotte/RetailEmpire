import type { Metadata } from 'next'
import { connection } from 'next/server'
import { FinancePage } from './finance-page'

export const metadata: Metadata = { title: 'Finanze' }

/**
 * `/dev/finance`: «Finanze» nel tablet vero, sopra la mappa piatta e le regole finte. Finché non ha il suo pulsante nella barra in basso si apre
 * dall'ingranaggio, al posto della pagina «Partita». Di suo ogni pagina ha l'esempio pieno; con `?show=empty` quello vuoto.
 */
export default async function Page({ searchParams }: { readonly searchParams: Promise<{ readonly show?: string }> }) {
  await connection()
  return <FinancePage show={(await searchParams).show === 'empty' ? 'empty' : 'full'} />
}
