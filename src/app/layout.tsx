import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { GAME_NAME } from '@/shared/brand'
import './globals.css'

export const metadata: Metadata = {
  // le icone del sito sono qui accanto, favicon.ico e apple-icon.png: Next le trova dal nome (AS-134)
  title: GAME_NAME,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  )
}
