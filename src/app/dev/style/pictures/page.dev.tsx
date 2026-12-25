import type { Metadata } from 'next'
import { PicturesPage } from './pictures-page'

export const metadata: Metadata = { title: 'Le miniature' }

/** Le immagini che lo studio dà alle pagine: l'insegna di «Nuova partita». Nell'indirizzo si possono scrivere `name`, `symbol`, `main` e `second`. */
export default async function Page({ searchParams }: { readonly searchParams: Promise<Readonly<Record<string, string | undefined>>> }) {
  const { name = 'Via Roma', symbol = '0', main = '24', second = '25' } = await searchParams
  return <PicturesPage start={{ name, symbol: Number(symbol), main: Number(main), second: Number(second) }} />
}
