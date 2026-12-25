// Il controllo dei confini, con file scritti a caso: qualunque cosa ci sia intorno, un import vietato si vede, e una parola
// dentro un testo o un commento non passa per un import. Lo stesso seme dà sempre gli stessi file.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT, boundaryProblems, impurities, mentionsOf } from './setup/boundaries'

/** Un generatore qualsiasi, con il suo seme: qui non serve quello del gioco. */
function random(seed: number): <T>(from: readonly T[]) => T {
  let state = seed
  return (from) => {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9
    return from[(state >>> 0) % from.length]
  }
}

const SPACE = ['', ' ', '\n', '\t', ' /* import "finto" */ ', ' // import "finto"\n']
/** Fra due parole uno spazio ci vuole. */
const GAP = SPACE.slice(1)
/** Righe che nominano qualcosa senza importarlo. */
const DECOYS = [
  'const a = "import { x } from \\"finto\\""', "const b = 'from \"finto\"'", 'const c = `import("finto")`', '/* export * from "finto" */', '// import x from "finto"',
  'const d = /import "finto"/', 'const e = { import: "finto", from: "finto" }', 'const f = "/*"', 'const g = "*/"', 'const h = `${"`"} //`', 'const i = a / b / c', "const l = 'l\\'import'",
  'const m = /[/*]/', 'const n = /`/', 'const o = /["\']/', 'const p = <T,>(x: T) => x',
]
const quote = (name: string, pick: ReturnType<typeof random>) => { const mark = pick(['"', "'"]); return `${mark}${name}${mark}` }

/** Un import vero, scritto in uno dei tanti modi. */
function importOf(name: string, pick: ReturnType<typeof random>): string {
  const s = () => pick(SPACE)
  const w = () => pick(GAP)
  const text = quote(name, pick)
  return pick([
    () => `import${s()}{${s()}a1${s()}}${s()}from${s()}${text}`,
    () => `import${w()}type${w()}{ T }${s()}from${s()}${text}`,
    () => `import${w()}all${w()}from${s()}${text}`,
    () => `import${s()}*${s()}as${w()}all${w()}from${s()}${text}`,
    () => `import${s()}${text}`,
    () => `export${s()}*${s()}from${s()}${text}`,
    () => `export${s()}{${s()}a1${w()}as${w()}b1${s()}}${s()}from${s()}${text}`,
    () => `const z = await import${s()}(${s()}${text}${s()})`,
    () => `const z = require${s()}(${text})`,
    () => `const z = new Worker(new URL(${text},${s()}import.meta.url))`,
  ])()
}

test('TECNICA 3: un import si vede comunque sia scritto, e solo quello', () => {
  for (let seed = 1; seed <= 3_000; seed += 1) {
    const pick = random(seed)
    const lines = Array.from({ length: pick([0, 1, 3, 6]) }, () => pick(DECOYS))
    lines.splice(pick([0, 1, 2, 3, 4, 5]), 0, importOf('../runtime/client', pick))
    const source = lines.join(pick(['\n', ';\n', '\n\n']))
    assert.deepEqual(mentionsOf(source).modules, ['../runtime/client'], `seme ${seed}:\n${source}`)
    assert.equal(boundaryProblems(path.join(ROOT, 'src/rules/step.ts'), source).length, 1, `seme ${seed}:\n${source}`)
  }
})

test('TECNICA 3: nelle regole un orologio o un calcolo diverso da un browser all’altro si vede ovunque sia', () => {
  const guilty = ['Date.now()', 'new Date()', 'performance.now()', 'Math.random()', 'Math.sin(1)', 'Math["random"]()', '(2).toFixed(1)', '2 ** 3', '[2, 1].sort()', 'Object.keys({ a: 1 })', 'setTimeout(f, 1)', 'crypto.randomUUID()', 'new Intl.NumberFormat()']
  const around: Array<(bad: string) => string> = [
    (bad) => `export const x = ${bad}`, (bad) => `export function f() { return [${bad}] }`, (bad) => `const o = { a: { b: () => ${bad} } }`, (bad) => `if (1) { g(${bad}) }`,
    (bad) => `const t = \`\${${bad}}\``, (bad) => `class A { v = ${bad} }`, (bad) => `for (const q of [${bad}]) h(q)`, (bad) => `const w = 1 ? ${bad} : 0`,
  ]
  const innocent = ['const dateOf = 1', 'const s = "Date.now()"', '// Math.random()', 'const m = Math.floor(1)', 'const o = { Date: 1, performance: 2 }', 'type Date1 = { crypto: number }', 'const k = [2, 1].sort((a, b) => a - b)']
  for (let seed = 1; seed <= 3_000; seed += 1) {
    const pick = random(seed)
    const clean = Array.from({ length: pick([0, 2, 5]) }, () => pick(innocent)).join('\n')
    assert.deepEqual(impurities(clean), [], `seme ${seed}:\n${clean}`)
    const bad = pick(guilty)
    const source = `${clean}\n${pick(around)(bad)}\n${pick(innocent)}`
    assert.ok(impurities(source).length >= 1, `seme ${seed}, ${bad}:\n${source}`)
  }
})
