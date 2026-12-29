// Le schede di un pezzo di muro e dell'insegna (capitolo 8, SC-45, SC-59, SC-64). Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { WallPage } from '@/shared/pages/wall'
import { wall as EXAMPLES } from '@/stand-in/rules/pages/wall'
import { sign as SIGNS } from '@/stand-in/rules/pages/sign'
import { Company } from '@/ui/cards/sign-card'
import { RemovalQuestion, WallActions, WallFacts } from '@/ui/cards/wall-card'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { PageName } from '@/ui/parts/back'

const SHOP = { company: { symbol: 0, main: 24, second: 25 } } as unknown as ShownShop
const html = (thing: ReactNode): string => renderToStaticMarkup(<ShopContext value={SHOP}><PageName value="Muro">{thing}</PageName></ShopContext>).replaceAll('\u00a0', ' ')
const words = (thing: ReactNode): string[] => html(thing).split(/<[^>]*>/).filter(Boolean)

const facts = (page: Partial<WallPage>): string[] => words(<WallFacts page={{ ...EXAMPLES.full, ...page }} />)
const actions = (can: WallPage['can']): string => html(<WallActions of={{ wall: EXAMPLES.full.edge, side: 0 }} page={{ ...EXAMPLES.full, can }} onRemove={() => undefined} takesFocus={false} />)

test('SC-59: di un pezzo di muro si legge quanto è largo; di una porta, o di un pezzo fra due stanze, anche che cosa divide', () => {
  assert.deepEqual(facts({}), ['Larghezza: 1 casella'])
  assert.deepEqual(facts(EXAMPLES.empty), ['Larghezza: 2 caselle', 'Tra la sala e l’esterno'])
  assert.deepEqual(facts({ door: 'loading', sides: ['outside', 'back'], width: 2 }), ['Larghezza: 2 caselle', 'Tra il retro e l’esterno'])
  assert.deepEqual(facts({ sides: ['sales', 'back'] }), ['Larghezza: 1 casella', 'Tra la sala e il retro'])
})

test('SC-59, CO-33: un pezzo che si può toccare ha i quattro pulsanti; un muro pieno non si sposta; un pezzo che nella fase 1 non si tocca si dipinge e basta', () => {
  const no = { code: 'impossible' } as const, buttons = (can: WallPage['can']): string[] => [...actions(can).matchAll(/<button.*?<\/button>/g)].map(([button]) => button.replace(/<[^>]*>/g, ''))
  assert.deepEqual(buttons({ change: null, move: null, remove: null }), ['Cambia pezzo', 'Dipingi', 'Sposta', 'Demolisci'])
  assert.deepEqual(buttons({ change: null, move: no, remove: { code: 'wall.closesBuilding' } }), ['Cambia pezzo', 'Dipingi', 'Demolisci'])
  assert.deepEqual(buttons({ change: no, move: no, remove: no }), ['Dipingi'])
})

test('SC-10, CO-32: «Demolisci» spento dice perché, accanto', () => {
  const off = actions(EXAMPLES.empty.can), [, why] = /aria-describedby="([^"]+)"[^>]*>Demolisci/.exec(off) ?? []
  assert.match(off, /<button[^>]*aria-disabled="true"[^>]*>Demolisci/)
  assert.match(off, new RegExp(`id="${why}"[^>]*>Serve almeno un ingresso`))
})

test('SC-45, CO-35: prima di demolire si legge quanto torna, o niente se il pezzo c’era già', () => {
  const ask = (page: WallPage): string[] => words(<RemovalQuestion page={page} />)
  assert.deepEqual(ask({ ...EXAMPLES.full, back: 12_000 }), ['Demolire questo pezzo?', 'Ti tornano 120 €'])
  assert.deepEqual(ask({ ...EXAMPLES.full, back: 100 }), ['Demolire questo pezzo?', 'Ti torna 1 €'])
  assert.deepEqual(ask(EXAMPLES.empty), ['Demolire questo pezzo?', 'Non torna niente: c’era già.'])
})

test('SC-64, SC-190, PA-21 e PA-26: dell’insegna si leggono il nome e il simbolo; i due colori si scelgono fra sei, con il nome accanto, e quello dell’altra riga è spento', () => {
  const card = html(<Company page={SIGNS.full} typed={SIGNS.full.name} onType={() => undefined} />)
  assert.deepEqual(card.split(/<[^>]*>/).filter(Boolean), ['Insegna', 'Supermercato Dell&#x27;Angolo', 'Principale', 'Verde', 'Secondario', 'Arancio', 'Annulla'])
  const inputs = [...card.matchAll(/<input[^>]*>/g)].map(([input]) => input), named = (which: string): string[] => inputs.filter((input) => input.includes(which)).map((input) => /aria-label="([^"]*)"/.exec(input)?.[1] ?? '')
  assert.deepEqual([inputs.length, named('checked=""'), named('disabled=""')], [12, ['Verde', 'Arancio'], ['Arancio, già scelto nell’altra riga', 'Verde, già scelto nell’altra riga']])
})
