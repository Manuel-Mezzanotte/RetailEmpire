import type { Metadata } from 'next'
import { connection } from 'next/server'
import { InBrowser } from '@/ui'
import { PartsPage } from './parts-page'
import { Pictures } from './pictures'
import { WindowPage, type WindowName } from './windows'

export const metadata: Metadata = { title: 'I pezzi dell’interfaccia' }

const WINDOWS: readonly WindowName[] = ['card', 'sale', 'pick', 'order', 'build']
interface Address { readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }

/**
 * `/dev/ui`: i mattoni delle finestre, tutti in una pagina, in ogni stato (docs/finestre/MATTONI.md). Con `?window=card`, `sale`, `pick`,
 * `order` o `build` c'è una finestra intera montata con loro, da mettere accanto alla sua tavola: i dati sono scritti qui, e non si gioca.
 */
export default async function Page({ searchParams }: Address) {
  await connection()
  const { window } = await searchParams, which = WINDOWS.find((one) => one === window)
  return <InBrowser><Pictures>{which ? <WindowPage which={which} /> : <PartsPage />}</Pictures></InBrowser>
}
