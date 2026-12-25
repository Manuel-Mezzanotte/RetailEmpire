// L'ultimo pezzo di `npm run build` si ferma davvero se nel gioco per il sito c'è una controfigura (docs/TECNICA.md, 11). Come le si
// trova in un gioco costruito lo prova stand-ins.game.ts; qui, con due file finti, si guarda che trovarne una fermi tutto.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

const AFTER_BUILD = path.resolve(import.meta.dirname, '../../scripts/app/after-build.ts')

/** Finisce un gioco costruito finto: `source` è un sorgente in più nel programma del sito, `text` ciò che c'è scritto in un file che va al browser. */
function finish(source: string, text: string, DEV_PAGES = ''): { status: number | null; stderr: string } {
  const folder = mkdtempSync(path.join(tmpdir(), 'after-build-'))
  for (const part of ['server/app', 'static/chunks']) mkdirSync(path.join(folder, '.next', part), { recursive: true })
  writeFileSync(path.join(folder, '.next/server/app/page.js.map'), JSON.stringify({ sources: ['[project]/src/app/page.tsx', source] }))
  writeFileSync(path.join(folder, '.next/static/chunks/main.js'), `console.log(${JSON.stringify(text)})`)
  const { status, stderr } = spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), AFTER_BUILD], { cwd: folder, encoding: 'utf8', env: { ...process.env, DEV_PAGES } })
  return { status, stderr }
}

test('TECNICA 11: con dentro una controfigura o una pagina di sviluppo, il gioco per il sito non si costruisce', () => {
  assert.deepEqual(finish('[project]/src/ui/index.ts', 'una scritta qualunque'), { status: 0, stderr: '' })
  for (const [source, text, found] of [
    ['[project]/src/stand-in/world/flat-map.ts', '', /src\/stand-in\/world\/flat-map\.ts/],
    ['[project]/src/app/dev/style/page.tsx', '', /src\/app\/dev\/style\/page\.tsx/],
    ['[project]/src/ui/index.ts', 'STAND_IN: regole finte', /static\/chunks\/main\.js/],
  ] as const) {
    const { status, stderr } = finish(source, text)
    assert.equal(status, 1, `${source} «${text}»`)
    assert.match(stderr, found)
  }
  // per provare sul Mac le pagine di sviluppo servono: si chiedono, e allora ci stanno
  assert.equal(finish('[project]/src/app/dev/style/page.tsx', 'STAND_IN: regole finte', '1').status, 0)
})
