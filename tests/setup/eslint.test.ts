// Le regole di ESLint scritte per questo gioco (docs/TECNICA.md, 3, 4 e 8). Togliendone una `npm run lint` passa lo stesso, perché
// nel codice di oggi non c'è niente che la violi: qui le si dà apposta un pezzo di codice sbagliato, e deve accorgersene.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { ESLint } from 'eslint'

const ROOT = path.resolve(import.meta.dirname, '../..')
const eslint = new ESLint({ cwd: ROOT })

/** Che cosa dice ESLint di un file del progetto, se dentro ci fosse scritto questo. Il file sul disco non si tocca. */
async function saidOf(file: string, code: string): Promise<readonly string[]> {
  const [{ messages }] = await eslint.lintText(code, { filePath: path.join(ROOT, file) })
  return messages.filter(({ severity }) => severity === 2).map(({ ruleId, message }) => `${ruleId ?? 'errore'}: ${message}`)
}
const RULES = 'src/rules/index.ts', PAGE = 'src/app/page.tsx'

test('TECNICA 4: nelle regole un numero scritto a mano è un errore, tranne 0, 1, 2 e −1', async () => {
  for (const wrong of ['40', '-2', '0.5', '3', '1_000', '0x10', '-0']) {
    const said = await saidOf(RULES, `export const value = ${wrong}\n`)
    assert.equal(said.length, 1, `${wrong}: ${said.join(' · ')}`)
    assert.match(said[0], /^no-restricted-syntax: /, wrong)
  }
  assert.deepEqual(await saidOf(RULES, 'export const values = [0, 1, 2, -1]\n'), [])
  // fuori dalle regole un numero può stare: una misura del disegno, un tempo di attesa
  assert.deepEqual(await saidOf(PAGE, 'export const value = 40\n'), [])
})

test('TECNICA 8: un’attesa di cui nessuno guarda l’esito è un errore, anche nascosta con `void` o dentro una funzione', async () => {
  const work = 'export const work = async (): Promise<void> => { await Promise.resolve() }\n'
  for (const file of [RULES, PAGE]) {
    for (const wrong of ['work()', 'void work()', '[1].forEach(async () => { await work() })']) {
      const said = await saidOf(file, `${work}export function start(): void { ${wrong} }\n`)
      assert.equal(said.length, 1, `${file}, ${wrong}: ${said.join(' · ')}`)
      assert.match(said[0], /^@typescript-eslint\/no-(floating|misused)-promises: /, wrong)
    }
    assert.deepEqual(await saidOf(file, `${work}export async function start(): Promise<void> { await work() }\n`), [])
  }
})

test('TECNICA 8: un `catch` vuoto è un errore, anche con dentro un commento', async () => {
  for (const file of [RULES, PAGE]) {
    for (const inside of ['', '/* non importa */', '// non importa\n']) {
      const said = await saidOf(file, `export function start(): void { try { start() } catch { ${inside} } }\n`)
      assert.ok(said.some((line) => line.includes('Un errore non si ingoia')), `${file}, «${inside}»: ${said.join(' · ')}`)
    }
  }
})
