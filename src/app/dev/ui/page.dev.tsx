import type { Metadata } from 'next'
import { connection } from 'next/server'
import { InBrowser } from '@/ui'
import { PartsPage } from './parts-page'

export const metadata: Metadata = { title: 'I pezzi dell’interfaccia' }

/** `/dev/ui`: i pezzi comuni dell'interfaccia, tutti in una pagina. */
export default async function Page() {
  await connection()
  return <InBrowser><PartsPage /></InBrowser>
}
