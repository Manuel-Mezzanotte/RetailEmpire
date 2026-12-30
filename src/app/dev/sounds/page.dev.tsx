import type { Metadata } from 'next'
import { connection } from 'next/server'
import { InBrowser } from '@/ui'
import { SoundsPage } from './sounds-page'

export const metadata: Metadata = { title: 'I suoni' }

/** `/dev/sounds`: tutti i suoni del gioco, da ascoltare uno per uno, da più vicino e da più lontano, con poca e con tanta gente. */
export default async function Page() {
  await connection()
  return <InBrowser><SoundsPage /></InBrowser>
}
