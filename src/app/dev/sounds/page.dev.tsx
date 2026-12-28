import type { Metadata } from 'next'
import { connection } from 'next/server'
import { InBrowser } from '@/ui'
import { SoundsPage } from './sounds-page'

export const metadata: Metadata = { title: 'I suoni' }

/** `/dev/sounds`: tutti i suoni del gioco, da ascoltare uno per uno e tutti insieme. Con `?test` il minuto di negozio dura tre secondi. */
export default async function Page() {
  await connection()
  return <InBrowser><SoundsPage /></InBrowser>
}
