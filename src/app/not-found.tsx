import { connection } from 'next/server'
import { GAME_NAME } from '@/shared/brand'

// Un indirizzo che non esiste. Come la prima pagina si prepara a ogni richiesta, per il codice della regola sui contenuti.
// TODO(giro 1): la frase vera, nelle due lingue, da src/text/…/entry.ts.
export default async function NotFound() {
  await connection()
  return (
    <main className="grid h-full place-items-center">
      <div className="flex flex-col items-center gap-3">
        <h1 className="text-3xl font-semibold">404</h1>
        {/* `a` e non `Link`: da qui si riparte da capo */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="underline underline-offset-4">
          {GAME_NAME}
        </a>
      </div>
    </main>
  )
}
