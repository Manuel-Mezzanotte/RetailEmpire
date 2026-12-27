import type { Metadata } from 'next'
import { connection } from 'next/server'
import { FinancePage } from './finance-page'

export const metadata: Metadata = { title: 'Prezzi' }

/**
 * `/dev/finance`: «Prezzi» nel tablet vero, sopra la mappa piatta e le regole finte. Finché in «Prodotti» non ha la sua linguetta si apre
 * dall'ingranaggio, al posto della pagina «Partita». Con `?refuse=yes` un prezzo cambiato è rifiutato. «Conto» e «Registro» sono già nel gioco.
 */
export default async function Page({ searchParams }: { readonly searchParams: Promise<{ readonly refuse?: string }> }) {
  await connection()
  const { refuse } = await searchParams
  return <FinancePage refuse={refuse === 'yes'} />
}
