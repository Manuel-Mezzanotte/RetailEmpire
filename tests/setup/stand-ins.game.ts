// `npm run build` si ferma se nel gioco per il sito trova una controfigura (docs/TECNICA.md, 11). Il gioco di test:game le ha
// dentro apposta, con le pagine di sviluppo: se lì non si vedessero più, quel controllo non fermerebbe più niente.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { findStandIns } from '../../scripts/app/stand-ins'

test('TECNICA 11: nel gioco con le pagine di sviluppo le controfigure si riconoscono, dalla parola e dai nomi dei file', () => {
  const { words, sources } = findStandIns(path.resolve(import.meta.dirname, '../../.next'))
  assert.ok(words.some((file) => file.includes(`${path.sep}static${path.sep}`)), 'la parola STAND_IN non c’è in nessun file mandato al browser')
  for (const folder of ['src/stand-in/rules/', 'src/stand-in/world/', 'src/app/dev/ready/']) assert.ok(sources.some((source) => source.startsWith(folder)), `${folder} non si vede: ${sources.join(', ')}`)
})
