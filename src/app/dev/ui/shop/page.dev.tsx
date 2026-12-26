import type { Metadata } from 'next'
import { connection } from 'next/server'
import { ShopPage } from './shop-page'

export const metadata: Metadata = { title: 'La schermata del negozio' }

interface Address { readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }

/**
 * `/dev/ui/shop`: la schermata del negozio, da aprire e chiudere. Di suo ha la mappa piatta e le regole finte; con `?rules=real` ci sono le
 * regole vere e il primo giorno, con `?world=real` il negozio 3D. `?game=new` apre una partita nuova, `broken` un salvataggio rovinato,
 * `missing` una partita pronta che non c'è. Con le regole finte, `?show=full` riempie ogni pagina con il suo esempio pieno, `empty` con
 * quello vuoto.
 */
export default async function Page({ searchParams }: Address) {
  await connection()
  const { rules, world, game, show } = await searchParams
  return <ShopPage realRules={rules === 'real'} realWorld={world === 'real'} which={String(game)} show={show === 'full' || show === 'empty' ? show : null} />
}
