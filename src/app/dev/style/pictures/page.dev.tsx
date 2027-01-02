import type { Metadata } from 'next'
import { InBrowser } from '@/ui'
import { LongList } from './long-list'
import { PicturesPage } from './pictures-page'

export const metadata: Metadata = { title: 'Le miniature' }

/**
 * Le immagini che lo studio dà alle pagine: l'insegna di «Nuova partita», gli arredi di «Costruisci» e i prodotti di «Ordina». Nell'indirizzo si
 * possono scrivere `name`, `symbol`, `main`, `second`, e `all` per vedere tutto il catalogo e non solo ciò che c'è in queste fasi. Con `list` c'è
 * invece un elenco lungo che scorre, con i riquadri del gioco, che chiede solo ciò che sta per vedersi; con `ahead` intanto si preparano tutte.
 */
export default async function Page({ searchParams }: { readonly searchParams: Promise<Readonly<Record<string, string | undefined>>> }) {
  const { name = 'Via Roma', symbol = '0', main = '24', second = '25', all, list, ahead } = await searchParams
  if (list !== undefined) return <InBrowser><LongList ahead={ahead !== undefined} /></InBrowser>
  return <PicturesPage start={{ name, symbol: Number(symbol), main: Number(main), second: Number(second), all: all !== undefined }} />
}
