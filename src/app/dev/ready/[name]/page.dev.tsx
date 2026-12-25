import { notFound } from 'next/navigation'
import { READY } from '@/ready'
import { ReadyShop } from './ready-shop'

interface Address {
  readonly params: Promise<{ readonly name: string }>
  readonly searchParams: Promise<{ readonly rules?: string | string[] }>
}

/** `/dev/ready/first-day`: una partita pronta sulla mappa piatta. Con `?rules=stand-in` in fondo al filo ci sono le regole finte. */
export default async function ReadyPage({ params, searchParams }: Address) {
  const { name } = await params, { rules } = await searchParams
  if (!READY.some((ready) => ready.name === name)) notFound()
  return <ReadyShop name={name} standIn={rules === 'stand-in'} />
}
