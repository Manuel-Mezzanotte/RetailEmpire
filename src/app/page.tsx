import { connection } from 'next/server'
import { GAME_NAME } from '@/shared/brand'

// La prima pagina. L'accesso, il menu e «Nuova partita» arrivano nel giro 1 della fase 1: per ora c'è solo il nome.
// Si prepara a ogni richiesta e non durante la costruzione: così i suoi script portano il codice della regola sui
// contenuti (src/proxy.ts), e il browser non ne blocca nessuno.
export default async function Home() {
  await connection()
  return (
    <main className="grid h-full place-items-center">
      <h1 className="font-condensed text-6xl font-semibold">{GAME_NAME}</h1>
    </main>
  )
}
