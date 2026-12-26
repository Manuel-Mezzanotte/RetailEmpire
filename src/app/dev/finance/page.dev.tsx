import type { Metadata } from 'next'
import { connection } from 'next/server'
import { FinancePage } from './finance-page'

export const metadata: Metadata = { title: 'Finanze' }

/**
 * `/dev/finance`: «Finanze» nel tablet vero, sopra la mappa piatta e le regole finte. Finché non ha il suo pulsante nella barra in basso si apre
 * dall'ingranaggio, al posto della pagina «Partita»: di suo il conto, con `?page=ledger` il registro, con `?page=prices` i prezzi, che nel gioco
 * stanno in «Prodotti». Ogni pagina ha l'esempio pieno; con `?show=empty` quello vuoto, e con `?refuse=yes` un prezzo cambiato è rifiutato.
 */
export default async function Page({ searchParams }: { readonly searchParams: Promise<{ readonly show?: string; readonly page?: string; readonly refuse?: string }> }) {
  await connection()
  const { show, page, refuse } = await searchParams
  return <FinancePage show={show === 'empty' ? 'empty' : 'full'} page={page === 'ledger' || page === 'prices' ? page : 'account'} refuse={refuse === 'yes'} />
}
