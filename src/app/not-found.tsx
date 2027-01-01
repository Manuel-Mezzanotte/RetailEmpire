import { connection } from 'next/server'
import { PageNotFound } from '@/ui'

// Un indirizzo che non esiste. Come la prima pagina si prepara a ogni richiesta, per il codice della regola sui contenuti.
export default async function NotFound() {
  await connection()
  return <PageNotFound />
}
