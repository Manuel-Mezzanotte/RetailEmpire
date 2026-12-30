// La pagina «Suoni» fuori da una partita: dal menu non c'è un negozio aperto, e non deve cercarlo. Come si usa lo prova settings.game.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SoundsPage } from '@/ui/settings/sounds'

test('SC-150, SC-155: «Suoni» si apre anche senza un negozio: vuole solo chi suona', () => {
  const html = renderToStaticMarkup(<SoundsPage sounds={{ volumes: () => undefined, sample: () => undefined }} />)
  assert.deepEqual([...html.matchAll(/type="range"[^>]*aria-label="([^"]+)"/g)].map(([, name]) => name), ['Generale', 'Casse', 'Porta', 'Avvisi', 'Lavori', 'Fuori', 'Gente'])
})
