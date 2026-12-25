import { spawnSync } from 'node:child_process'
import type { NextConfig } from 'next'
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants'
import { headerRules } from './src/server/security-headers'

/** La versione del gioco: i primi sette caratteri del commit. Nell'immagine git non c'è, e la passa chi la costruisce. */
function gameVersion(): string {
  const commit = process.env.NEXT_PUBLIC_BUILD || spawnSync('git', ['rev-parse', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8' }).stdout
  return commit?.trim().slice(0, 7) || 'dev'
}

export default function config(phase: string): NextConfig {
  // Le pagine di sviluppo (docs/TECNICA.md, 12) si chiamano `page.dev.tsx`, un nome che Next di suo non guarda. Esistono
  // con `npm run dev`, e con DEV_PAGES=1 davanti a `npm run build` e a `npm start`: solo sul Mac, mai nell'immagine.
  const devPages = phase === PHASE_DEVELOPMENT_SERVER || process.env.DEV_PAGES === '1'
  // Il progetto può stare dentro una copia di lavoro (.worktrees/…): la radice è questa cartella, non quella sopra.
  const root = import.meta.dirname
  return {
    pageExtensions: devPages ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
    // per l'immagine Docker: Next mette insieme da sé il server e solo i pacchetti che gli servono (.next/standalone)
    output: devPages ? undefined : 'standalone',
    env: { NEXT_PUBLIC_BUILD: gameVersion() },
    poweredByHeader: false,
    // Il gioco non usa le immagini ridimensionate da Next: spento, `/_next/image` risponde «non trovato». Acceso, chiunque
    // senza accesso potrebbe far lavorare il server a ridimensionare le immagini del sito.
    images: { unoptimized: true },
    // Next non scrive nel progetto i suoi file di istruzioni per gli assistenti: sono due opzioni, e senza la seconda
    // `next dev` fa nascere un AGENTS.md
    agentRules: false,
    experimental: { agentUpgrade: false },
    turbopack: { root },
    outputFileTracingRoot: root,
    headers: async () => headerRules({ devPages }),
    // i modelli con l'impronta nell'indirizzo (docs/TECNICA.md, 14)
    rewrites: async () => [{ source: '/models/:path*', destination: '/api/models/:path*' }],
  }
}
