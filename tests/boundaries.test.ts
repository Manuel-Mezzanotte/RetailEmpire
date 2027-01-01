// I confini fra le cartelle (docs/TECNICA.md, 3): ogni parte usa solo ciò che la tabella permette, e le regole non
// dipendono da niente. Da AI Giants. Il controllo sta in tests/setup/boundaries.ts.
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { GAME_NAME } from '../src/shared/brand'
import { ROOT, boundaryProblems, handWrittenNumbers, impurities, mentionsOf, namelessImports, read, sourceFiles, swallowedErrors, textsOf } from './setup/boundaries'

const at = (relative: string) => path.join(ROOT, relative)
const named = (file: string) => path.relative(ROOT, file)

/** I file scritti a mano di una cartella: quelli generati non li scrive nessuno. */
const written = (folder: string) => sourceFiles(at(folder)).filter((file) => !/[\\/]generated[\\/]/.test(file))

test('ogni cartella usa solo ciò che la tabella permette, e solo dalla sua porta', () => {
  const files = [...written('src'), ...written('scripts'), at('next.config.ts'), at('prisma.config.ts')]
  assert.ok(files.length >= 20, `file trovati: ${files.length}`)
  assert.deepEqual(files.flatMap((file) => boundaryProblems(file, read(file))), [])
})

test('regole, catalogo e formati comuni non usano il caso, l’orologio, la rete né le abitudini del computer', () => {
  const files = [...written('src/rules'), ...written('src/catalog'), ...written('src/shared')]
  assert.ok(files.length >= 3, `file trovati: ${files.length}`)
  assert.deepEqual(files.flatMap((file) => impurities(read(file)).map((what) => `${named(file)}, ${what}`)), [])
})

test('nelle regole un numero di gioco non si scrive a mano: solo 0, 1, 2 e −1', () => {
  assert.deepEqual(written('src/rules').flatMap((file) => handWrittenNumbers(read(file)).map((what) => `${named(file)}, ${what}`)), [])
})

test('nessun errore si ingoia: chi lo prende lo rilancia o lo passa a report()', () => {
  assert.deepEqual(written('src').flatMap((file) => swallowedErrors(read(file)).map((what) => `${named(file)}, ${what}`)), [])
})

test('nessun file fa qualcosa solo perché lo si importa: un import senza nomi sparirebbe dal gioco costruito', () => {
  assert.deepEqual(written('src').flatMap((file) => namelessImports(read(file), file).map((what) => `${named(file)}: ${what}`)), [])
  assert.deepEqual((JSON.parse(read(at('package.json'))) as { sideEffects?: unknown }).sideEffects, ['**/*.css'])
})

test('fra le pagine di sviluppo ogni file di Next si chiama *.dev.tsx: con un altro nome finirebbe online', () => {
  const special = /^(page|layout|template|route|loading|error|global-error|not-found|default|forbidden|unauthorized)\.[jt]sx?$/
  assert.deepEqual(sourceFiles(at('src/app/dev')).filter((file) => special.test(path.basename(file))).map(named), [])
})

test('TECNICA 11: ogni controfigura porta la parola STAND_IN in un suo testo, che resta nel gioco costruito', () => {
  const folders = readdirSync(at('src/stand-in'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `src/stand-in/${entry.name}`)
  assert.ok(folders.length >= 3, folders.join(', '))
  assert.deepEqual(folders.filter((folder) => !written(folder).some((file) => textsOf(read(file)).some((text) => text.includes('STAND_IN')))), [])
})

test('decisione 21: il nome del gioco è scritto solo in src/shared/brand.ts', () => {
  const words = new RegExp(GAME_NAME.replace(/\s+/g, '\\s+'), 'i')
  const text = /\.([cm]?[jt]sx?|css|json|prisma|sql|py|html|svg|txt|webmanifest)$/
  const files = ['src', 'scripts', 'tests', 'prisma', 'public', 'art'].flatMap((folder) => sourceFiles(at(folder), text))
  assert.ok(files.includes(at('src/shared/brand.ts')))
  assert.deepEqual(files.filter((file) => words.test(read(file))).map(named), ['src/shared/brand.ts'])
})

// Da qui in poi: il controllo stesso funziona? Senza queste prove, un controllo che non vede più niente sembrerebbe a posto.

test('il controllo vede gli import comunque siano scritti', () => {
  const cases: Array<[string, string]> = [
    [`import { a } from "@/app/page";`, '@/app/page'],
    [`import type { B } from "next/navigation";`, 'next/navigation'],
    [`export { c } from "../../app/layout";`, '../../app/layout'],
    [`export * from "./tutto";`, './tutto'],
    [`import "./solo-effetti";`, './solo-effetti'],
    [`import{a}from"senza-spazi";`, 'senza-spazi'],
    [`import {\n  a, // l'altro\n  b, /* "citazione" */\n} from "su-più-righe";`, 'su-più-righe'],
    [`const d = await import("three");`, 'three'],
    [`const d = await import("con-opzioni", { with: { type: "json" } });`, 'con-opzioni'],
    [`const w = new Worker(new URL("./worker.ts", import.meta.url));`, './worker.ts'],
    [`const f = require("node:fs");`, 'node:fs'],
    [`const testo = "x/*"; import { a } from "dopo-una-stringa"; const altro = "*/";`, 'dopo-una-stringa'],
    ['const inizio = /[/*]/\nimport { a } from "dopo-un-commento-finto"', 'dopo-un-commento-finto'],
    ['const accento = /`/\nimport { a } from "dopo-un-accento-finto"', 'dopo-un-accento-finto'],
    [`type A = import("tipo-in-riga").B`, 'tipo-in-riga'],
    [`import a = require("import-require")`, 'import-require'],
    [`declare module "modulo-allargato" {}`, 'modulo-allargato'],
  ]
  for (const [source, expected] of cases) assert.deepEqual(mentionsOf(source).modules, [expected], source)
  assert.deepEqual(mentionsOf(`// import { nascosto } from "commento";\n/* import "altro"; */\nconst r = /import "espressione"/`).modules, [])
})

test('il controllo vede le direttive reference e gli import con il nome calcolato', () => {
  assert.deepEqual(mentionsOf(`/// <reference lib="dom" />\nexport const a = 1;`).references, ['dom'])
  assert.deepEqual(mentionsOf(`/// <reference types="node" />\nexport const a = 1;`).references, ['node'])
  assert.deepEqual(mentionsOf(`/// <reference path="../app/tipi.d.ts" />\nexport const a = 1;`).references, ['../app/tipi.d.ts'])
  assert.equal(mentionsOf('const m = await import(`./${nome}`);').computedImports, 1)
  assert.equal(mentionsOf('const m = await import(nome);').computedImports, 1)
  assert.equal(mentionsOf('const u = new URL(nome, import.meta.url);').computedImports, 1)
  assert.equal(mentionsOf(`const m = await import("./fisso");`).computedImports, 0)
})

test('il controllo ferma ogni confine violato', () => {
  const violations: Array<[string, string, RegExp]> = [
    // le regole non usano niente, e il negozio 3D ne vede una porta sola
    ['src/rules/walk/step.ts', `import { Scene } from 'three'`, /«three» non è permesso in rules/],
    ['src/rules/walk/step.ts', `import { readFileSync } from 'node:fs'`, /«node:fs» non è permesso in rules/],
    ['src/rules/walk/step.ts', `import { go } from '@/runtime/client'`, /porta rules dentro runtime/],
    ['src/rules/walk/step.ts', `import { say } from '../../text'`, /porta rules dentro text/],
    ['src/rules/goods/order.ts', `import { TAKE_CRATE } from '@/catalog/numbers/goods'`, /non passa dalla porta di catalog/],
    ['src/world/scene.ts', `import { apply } from '@/rules'`, /non passa dalla porta di rules \(placement\/index\)/],
    ['src/world/scene.ts', `import { reach } from '@/rules/placement/reach'`, /non passa dalla porta di rules/],
    ['src/world/scene.ts', `import { useState } from 'react'`, /«react» non è permesso in world/],
    ['src/world/scene.ts', `import { play } from '../audio'`, /porta world dentro audio/],
    ['src/catalog/index.ts', `import { State } from '@/rules'`, /porta catalog dentro rules/],
    ['src/shared/frame.ts', `import { entry } from '@/catalog'`, /porta shared dentro catalog/],
    ['src/text/index.ts', `import { useState } from 'react'`, /«react» non è permesso in text/],
    // il tablet non conosce le regole, né il sito
    ['src/ui/tablet.tsx', `import { readPage } from '@/rules'`, /porta ui dentro rules/],
    ['src/ui/tablet.tsx', `import { loop } from '@/runtime/loop'`, /non passa dalla porta di runtime \(client\)/],
    ['src/ui/tablet.tsx', `import { getDatabase } from '@/server'`, /porta ui dentro server/],
    ['src/ui/tablet.tsx', `import { useRouter } from 'next/navigation'`, /«next\/navigation» non è permesso in ui/],
    ['src/ui/tablet.tsx', `import { Scene } from 'three'`, /«three» non è permesso in ui/],
    ['src/save/client.ts', `import { report } from '@/ui'`, /porta save dentro ui/],
    // il sito non sa giocare
    ['src/server/saves.ts', `import { unpack } from '@/rules'`, /porta server dentro rules/],
    ['src/server/saves.ts', `import { entry } from '@/catalog'`, /porta server dentro catalog/],
    ['src/app/page.tsx', `import { getDatabase } from '@/server/db/client'`, /non passa dalla porta di server/],
    ['src/app/page.tsx', `import { createGame } from '@/rules'`, /porta app dentro rules/],
    // nessuno usa le controfigure e le pagine di sviluppo
    ['src/ui/tablet.tsx', `import { fake } from '@/stand-in/rules'`, /porta ui dentro stand-in/],
    ['src/app/page.tsx', `import { fake } from '@/stand-in/server'`, /porta app dentro stand-in/],
    ['src/app/page.tsx', `import { stage } from './dev/ready/stage'`, /porta app dentro dev/],
    ['src/runtime/client.ts', `import { firstDay } from '@/ready'`, /porta runtime dentro ready/],
    // il processo delle regole si accende dalla sua porta: solo le pagine di sviluppo ne fanno uno loro
    ['src/ui/tablet.tsx', `import { start } from '@/runtime/worker'`, /non passa dalla porta di runtime \(client\)/],
    ['src/stand-in/world/index.ts', `import { start } from '@/runtime/worker'`, /non passa dalla porta di runtime \(client\)/],
    ['src/app/dev/ready/worker.ts', `import { loop } from '@/runtime/loop'`, /non passa dalla porta di runtime \(client, worker\)/],
    // dei modelli si importa solo l'elenco, e solo dal negozio 3D
    ['src/world/models.ts', `import shelf from '../../public/models/furniture/001.glb'`, /non passa dalla porta di public/],
    ['src/ui/tablet.tsx', `import models from '../../public/models/index.json'`, /porta ui dentro public/],
    ['src/pages/api/models/[[...path]].ts', `import { getDatabase } from '@/server'`, /non passa dalla porta di server \(models\)/],
    // fuori dall'albero
    ['src/helpers/list.ts', `export const a = 1`, /la cartella «helpers» non è nella tabella/],
    ['src/loose.ts', `export const a = 1`, /la cartella «loose» non è nella tabella/],
    ['src/ui/tablet.tsx', `import { a } from '../../../altrove/file'`, /esce dal progetto/],
    ['src/ui/tablet.tsx', `import { a } from '../../node_modules/clsx'`, /esce dal progetto/],
    ['src/rules/walk/step.ts', `/// <reference lib="dom" />\nexport const a = 1`, /direttiva/],
    ['src/rules/walk/step.ts', 'export const m = import(`./${nome}`)', /nome non è scritto per esteso/],
    ['scripts/models/check.ts', `import { catalog } from '@/catalog'`, /porta scripts\/models dentro catalog/],
    ['scripts/world/limits.ts', `import { setup } from '../app/setup'`, /non passa dalla porta di scripts\/app/],
    ['scripts/world/limits.ts', `import { apply } from '@/rules'`, /non passa dalla porta di rules/],
  ]
  for (const [file, source, expected] of violations) {
    const problems = boundaryProblems(at(file), source)
    assert.equal(problems.length, 1, `${file}: ${source} → ${JSON.stringify(problems)}`)
    assert.match(problems[0], expected)
  }
  const allowed: Array<[string, string]> = [
    ['src/rules/walk/step.ts', `import { roll } from '@/shared/dice'\nimport { goods } from '@/catalog'\nimport { free } from '../plan/cells'\nimport { canPlace } from '../placement/check'`],
    ['src/runtime/client.ts', `import { advance } from '@/rules'\nconst w = new Worker(new URL('./worker.ts', import.meta.url))`],
    ['src/runtime/worker.ts', `import { loop } from './loop'`],
    ['src/world/scene.ts', `import { Scene } from 'three'\nimport { MapControls } from 'three/addons/controls/MapControls.js'\nimport { canPlace } from '@/rules/placement'\nimport { money } from '@/text'`],
    ['src/ui/tablet.tsx', `import { useState } from 'react'\nimport { Button } from '@base-ui/react/button'\nimport { openGame } from '@/runtime/client'\nimport { createWorld } from '../world'\nimport { save } from '@/save/client'`],
    ['src/server/saves.ts', `import 'server-only'\nimport { z } from 'zod'\nimport { PrismaClient } from '@/generated/prisma/client'\nimport { NextResponse } from 'next/server'`],
    ['src/app/page.tsx', `import { connection } from 'next/server'\nimport './globals.css'\nimport { Menu } from '@/ui'\nimport { healthResponse } from '@/server'`],
    ['src/proxy.ts', `import { createNonce } from '@/server/security-headers'`],
    ['src/app/dev/ready/[name]/page.dev.tsx', `import { open } from '@/runtime/client'\nimport { createWorld } from '@/stand-in/world'\nimport { firstDay } from '@/ready'\nimport { apply } from '@/rules'`],
    ['src/app/dev/ready/worker.ts', `import { start } from '@/runtime/worker'\nimport { firstDay } from '@/ready'`],
    ['src/stand-in/world/index.ts', `import { createWorld } from '@/world'`],
    ['src/world/models.ts', `import models from '../../public/models/index.json'`],
    ['src/pages/api/models/[[...path]].ts', `import type { NextApiRequest } from 'next'\nimport { findModel } from '@/server/models'`],
    ['scripts/rules/play.ts', `import { createInterface } from 'node:readline'\nimport { createGame } from '@/rules'\nimport { firstDay } from '../../src/ready'\nimport { fakeShop } from '@/stand-in/rules'`],
    ['next.config.ts', `import { headerRules } from './src/server/security-headers'`],
  ]
  for (const [file, source] of allowed) assert.deepEqual(boundaryProblems(at(file), source), [], `${file}: ${source}`)
})

test('il controllo riconosce il caso, l’orologio e i calcoli diversi da un browser all’altro, comunque siano scritti', () => {
  const forbidden = [
    'const x = Math.random()', 'const { random } = Math', 'const m = Math; m.random()', `const x = Math['random']()`,
    'const x = Math.exp(1)', 'const x = Math.sqrt(2)', 'const x = Math.pow(2, 3)', 'const x = Math.PI', 'const x = 2 ** 3', 'let x = 2; x **= 3',
    'const now = Date.now()', 'const d = new Date()', 'const s = Date()', 'const t = performance.now()', 'const f = new Intl.NumberFormat()',
    'const s = (5).toLocaleString()', `const s = (5)['toLocaleString']()`, 'const s = x.toFixed(2)', `const c = 'a'.localeCompare('b')`,
    'const g = globalThis', 'setTimeout(() => {}, 1)', 'crypto.getRandomValues(new Uint8Array(1))', `fetch('/api/saves')`, 'localStorage.clear()',
    'for (const key in prices) use(key)', 'for (const key of Object.keys(prices)) use(key)', 'const v = Object.values(prices).map(use)',
    'Object.entries(prices).forEach(use)', 'const k = Object.keys(prices).sort()', 'const k = [3, 1].sort()', 'const k = Object.keys(prices).filter(use).sort(byText)',
  ]
  for (const source of forbidden) assert.ok(impurities(source).length > 0, `non fermato: ${source}`)

  const allowed = [
    'const x = Math.floor(3.5) + Math.imul(2, 3) + Math.trunc(1.2) + Math.min(1, 2)', 'const ok = Number.isSafeInteger(5)',
    'const data = { date: 1, random: 2, performance: 3 }; const y = data.date + data.random', 'interface State { self: number; process: string }',
    '// Math.random() e Date.now() nominati in un commento\nconst z = 1', `const text = 'Math.random e Date in una stringa'`,
    'const k = Object.keys(prices).sort(byText)', 'const k = Object.entries(prices).toSorted(byKey).map(use)', 'const k = list.sort((a, b) => a - b)',
    'for (const id of list) use(id)',
  ]
  for (const source of allowed) assert.deepEqual(impurities(source), [], source)
})

test('il controllo trova i numeri scritti a mano, comunque siano scritti', () => {
  for (const source of ['const a = 3', 'const a = { minutes: 40 }', 'if (n > 10) go()', 'const a = -2', 'const a = -0', 'const a = 0.5', 'const a = 1e3', 'const a = 0x10', 'const a = 5n', 'list[3]', 'const a = 60_000', 'enum Speed { slow = 7 }']) {
    assert.equal(handWrittenNumbers(source).length, 1, source)
  }
  for (const source of ['const a = 0', 'const a = 1 + 2', 'const a = -1', 'list[0]', `const a = '40'`, '// 40 minuti', 'const a40 = 1']) {
    assert.deepEqual(handWrittenNumbers(source), [], source)
  }
})

test('il controllo trova gli errori ingoiati', () => {
  for (const source of [
    'try { go() } catch {}', 'try { go() } catch (error) { console.error(error) }', 'try { go() } catch { return null }', 'go().catch(() => {})',
    'go().catch(() => null)', 'go().then(ok, () => undefined)', 'go().catch(console.error)', 'try { go() } catch { /* pazienza */ }',
    'new Promise((resolve, reject) => { go().then(resolve, resolve) })', 'new Promise((resolve, reject) => { try { go() } catch { resolve() } })', 'go().then(ok, reject)',
    'const show = (error) => { draw(error) }; go().catch(show)', 'function undo() { throw new Error("altro") } try { go() } catch { undo() }',
    'const a = (error) => b(error), b = (error) => a(error); go().catch(a)',
  ]) assert.equal(swallowedErrors(source).length, 1, source)
  for (const source of [
    'try { go() } catch (error) { report(error); return null }', 'try { go() } catch (error) { throw new Error("no", { cause: error }) }', 'go().catch(report)',
    'go().catch((error) => report(error))', 'go().catch((error) => { undo(); throw error })', 'go().then(ok)', 'try { go() } finally { end() }',
    'go().catch(this.report)', 'new Promise((resolve, reject) => { go().then(resolve, reject) })', 'new Promise(function (yes, no) { go().catch(no) })',
    'new Promise((resolve, reject) => { try { go() } catch (error) { reject(error) } })',
    'const problem = (error) => { show(error); report(error) }; go().catch(problem)', 'function problem(error) { report(error) } try { go() } catch (error) { problem(error) }',
  ]) assert.deepEqual(swallowedErrors(source), [], source)
})

test('il controllo trova gli import senza nomi', () => {
  for (const source of [`import './avvio'`, `import '@/text'`, `import {} from './avvio'`, `export {} from './avvio'`, `import 'three'`]) assert.equal(namelessImports(source).length, 1, source)
  for (const source of [`import './globals.css'`, `import 'server-only'`, `import { a } from './avvio'`, `import a from './avvio'`, `import * as a from './avvio'`, `import type { A } from './avvio'`, `export * from './avvio'`, `export { a } from './avvio'`, `export {}`, `const a = await import('./avvio')`]) {
    assert.deepEqual(namelessImports(source), [], source)
  }
})

test('il controllo legge i testi e non i commenti', () => {
  assert.deepEqual(textsOf('const a = "uno" // STAND_IN\nconst b = `due ${a} tre ${a} quattro`\nconst c = <p title="cinque">sei</p>'), ['uno', 'due ', ' tre ', ' quattro', 'cinque', 'sei'])
})

test('le cartelle dell’albero ci sono, ognuna con la sua porta', () => {
  const doors = [
    'catalog/index.ts', 'rules/index.ts', 'rules/placement/index.ts', 'runtime/client.ts', 'runtime/worker.ts', 'ready/index.ts', 'world/index.ts', 'audio/index.ts',
    'ui/index.ts', 'text/index.ts', 'save/client.ts', 'save/worker.ts', 'server/index.ts', 'stand-in/rules/index.ts', 'stand-in/world/index.ts', 'stand-in/server/index.ts',
  ]
  // una porta può anche essere .tsx
  assert.deepEqual(doors.filter((door) => !existsSync(at(`src/${door}`)) && !existsSync(at(`src/${door}x`))), [])
})
