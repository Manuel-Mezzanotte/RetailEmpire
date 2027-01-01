// Le schede di un pezzo di muro e dell'insegna (capitolo 8, SC-45, SC-59, SC-64). Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { WallPage } from '@/shared/pages/wall'
import { wall as EXAMPLES } from '@/stand-in/rules/pages/wall'
import { sign as SIGNS } from '@/stand-in/rules/pages/sign'
import { Company } from '@/ui/cards/sign-card'
import { RemovalQuestion, Swaps, WallActions, WallFacts } from '@/ui/cards/wall-card'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { PageName } from '@/ui/parts/back'

const SHOP = { company: { symbol: 0, main: 24, second: 25 } } as unknown as ShownShop
const html = (thing: ReactNode): string => renderToStaticMarkup(<ShopContext value={SHOP}><PageName value="Muro">{thing}</PageName></ShopContext>).replaceAll('\u00a0', ' ')
const words = (thing: ReactNode): string[] => html(thing).split(/<[^>]*>/).filter(Boolean)

/** Perché un colore è spento: è scritto solo per chi legge ad alta voce. */
const TAKEN = 'già scelto nell’altra riga'

const facts = (page: Partial<WallPage>): string[] => words(<WallFacts page={{ ...EXAMPLES.full, ...page }} />)
const actions = (page: Partial<WallPage>): string => html(<WallActions of={{ wall: EXAMPLES.full.edge, side: 0 }} page={{ ...EXAMPLES.full, ...page }} onRemove={() => undefined} takesFocus={false} />)

/** Le scritte di ogni pulsante. */
const buttons = (all: string): string[] => [...all.matchAll(/<button.*?<\/button>/g)].map(([button]) => button.replace(/<[^>]*>/g, ' ').trim().replace(/ +/g, ' '))

test('SC-59, CO-127: di un pezzo di muro si legge quanto è largo; di una porta anche chi ci passa, e di un pezzo fra due stanze che cosa divide', () => {
  assert.deepEqual(facts({}), ['Larga 1 casella'])
  assert.deepEqual(facts({ piece: 'structure-wall' }), ['Largo 1 casella'])
  assert.deepEqual(facts(EXAMPLES.empty), ['Largo 2 caselle', 'Entrano i clienti'])
  assert.deepEqual(facts({ ...EXAMPLES.empty, door: 'loading', sides: ['outside', 'back'] }), ['Largo 2 caselle', 'Entra la merce'])
  assert.deepEqual(facts({ sides: ['sales', 'back'] }), ['Larga 1 casella', 'Tra la sala e il retro'])
})

test('SC-59, CO-127, CO-128: sotto «Cambialo con» ci sono gli altri pezzi, con il loro prezzo; quanto torna di quello di adesso lo sente anche chi non vede, e uno che non si può mettere dice perché', () => {
  const all = html(<Swaps page={EXAMPLES.full} />)
  // i prezzi di CO-38: il muro pieno è gratis, 80, 200 e 400 €; la vetrata è quella che c'è già
  assert.deepEqual(buttons(all), ['Muro gratis', 'Finestra 80 €', 'Finestra grande 200 €', 'Ingresso 400 €'])
  assert.deepEqual([...all.matchAll(/aria-label="([^"]*)"/g)].map(([, label]) => label), ['Muro, gratis, ti tornano 120 €', 'Finestra, 80 €, ti tornano 120 €', 'Finestra grande, 200 €, ti tornano 120 €', 'Ingresso, 400 €, ti tornano 120 €'])
  assert.doesNotMatch(all, /aria-disabled/)
  // verso il retro lo stesso pezzo è un portone (CO-127)
  assert.equal(buttons(html(<Swaps page={{ ...EXAMPLES.full, sides: ['back', 'outside'] }} />)).at(-1), 'Portone 400 €')
  // l'unico ingresso non si cambia con un pezzo da cui non si entra (CO-32)
  const last = html(<Swaps page={EXAMPLES.empty} />)
  assert.equal(last.match(/<button(?=[^>]*aria-disabled="true")[^>]*title="Serve almeno un ingresso/g)?.length, 4)
  assert.equal(html(<Swaps page={{ ...EXAMPLES.full, swaps: [] }} />), '')
})

test('SC-59, CO-33: un pezzo che si può toccare si dipinge, si sposta gratis e si demolisce; un muro pieno non si sposta; un pezzo che nella fase 1 non si tocca si dipinge e basta', () => {
  const no = { code: 'impossible' } as const, of = (can: WallPage['can']): string[] => buttons(actions({ can }))
  assert.deepEqual(of({ change: null, move: null, remove: null }), ['Dipingi', 'Sposta, gratis', 'Demolisci'])
  assert.deepEqual(of({ change: null, move: no, remove: { code: 'wall.closesBuilding' } }), ['Dipingi', 'Demolisci'])
  assert.deepEqual(of({ change: no, move: no, remove: no }), ['Dipingi'])
})

test('SC-10, CO-32, CO-35: accanto a «Demolisci» si legge quanto torna, e quando è spento perché', () => {
  assert.match(actions({}), />Se lo togli ti tornano 120 €</)
  assert.match(actions({ back: 0 }), />Se lo togli non ti torna niente</)
  const off = actions(EXAMPLES.empty), button = /<button(?=[^>]*aria-disabled="true")[^>]*aria-describedby="([^"]+)"[^>]*>(?:<svg.*?<\/svg>)?(?:<span>)?Demolisci/.exec(off)
  assert.ok(button, 'spento e con il suo perché')
  assert.match(off, new RegExp(`id="${button[1]}"[^>]*>Serve almeno un ingresso`))
  assert.doesNotMatch(off, /Se lo togli/)
})

test('SC-45, CO-35: prima di demolire si legge quanto torna, con il «+», o niente se il pezzo c’era già', () => {
  const ask = (page: WallPage): string => html(<RemovalQuestion page={page} />)
  assert.match(ask(EXAMPLES.full), /role="group" aria-label="Demolire questo pezzo\?"/)
  assert.deepEqual(words(<RemovalQuestion page={EXAMPLES.full} />), ['Ti tornano', '+120,00 €'])
  assert.deepEqual(words(<RemovalQuestion page={EXAMPLES.empty} />), ['Non torna niente: c’era già.'])
})

test('SC-64, SC-190, PA-19, PA-21 e PA-26: dell’insegna si cambiano il nome, fino a 24 lettere, e i due colori, fra sei con il nome accanto; quello dell’altra riga è spento e dice perché', () => {
  const card = html(<Company page={SIGNS.full} typed={SIGNS.full.name} onType={() => undefined} />)
  assert.match(card, /<input(?=[^>]*aria-label="Nome del negozio")[^>]*value="Supermercato Dell&#x27;Angolo"/)
  assert.deepEqual(words(<Company page={SIGNS.full} typed={SIGNS.full.name} onType={() => undefined} />).filter((one) => !/^\d/.test(one)), ['Insegna', 'Colore principale', 'Verde', TAKEN, 'Secondo colore', 'Arancio', TAKEN, 'Annulla', 'Fatto'])
  assert.match(card, />24 su 24</)
  const swatches = [...card.matchAll(/<button[^>]*class="swatch[^>]*>/g)].map(([one]) => one), named = (which: string): string[] => swatches.filter((one) => one.includes(which)).map((one) => /aria-label="([^"]*)"/.exec(one)?.[1] ?? '')
  assert.deepEqual([swatches.length, named('aria-pressed="true"'), named('aria-disabled="true"')], [12, ['Verde', 'Arancio'], ['Arancio', 'Verde']])
})

test('SC-10, SC-190: un colore spento dice il suo nome e perché: fermandoci il mouse, e a chi legge ad alta voce', () => {
  const card = html(<Company page={SIGNS.full} typed={SIGNS.full.name} onType={() => undefined} />)
  const said = [...card.matchAll(/<button[^>]*class="swatch.*?<\/button>/g)].map(([one]) => {
    const about = /aria-describedby="([^"]*)"/.exec(one)?.[1]
    return { spent: one.includes('aria-disabled="true"'), title: /title="([^"]*)"/.exec(one)?.[1], why: about ? new RegExp(`<span id="${about}" hidden="">([^<]*)<`).exec(one)?.[1] : null }
  })
  assert.deepEqual(said.filter(({ spent }) => spent), ['Arancio', 'Verde'].map((name) => ({ spent: true, title: `${name}, ${TAKEN}`, why: TAKEN })))
  // quelli che si possono scegliere hanno solo il nome
  assert.deepEqual(said.filter(({ spent }) => !spent).map(({ title, why }) => [title, why]).slice(0, 2), [['Verde', null], ['Blu', null]])
})
