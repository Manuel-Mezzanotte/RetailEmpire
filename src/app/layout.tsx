import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { GAME_NAME } from '@/shared/brand'
import './globals.css'

export const metadata: Metadata = {
  title: GAME_NAME,
  // Il logo arriva a fine fase 1 (AS-134). Fino ad allora un'icona vuota: senza, il browser ne cerca una che non c'è e
  // scrive un errore nella console.
  icons: { icon: 'data:,' },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  )
}
