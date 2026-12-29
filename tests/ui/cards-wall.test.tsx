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

const facts = (page: Partial<WallPage>): string[] => words(<WallFacts page={{ ...EXAMPLES.full, ...page }} />)
const actions = (can: WallPage['can']): string => html(<WallActions of={{ wall: EXAMPLES.full.edge, side: 0 }} page={{ ...EXAMPLES.full, can }} onRemove={() => undefined} takesFocus={false} />)

test('SC-59: di un pezzo di muro si legge quanto è largo; di una porta anche chi ci passa, e di un pezzo fra due stanze che cosa divide', () => {
  // la vetrata è larga, il muro è largo
  assert.deepEqual(facts({}), ['Larga 1 casella'])
  assert.deepEqual(facts({ piece: 'structure-wall' }), ['Largo 1 casella'])
  assert.deepEqual(facts(EXAMPLES.empty), ['Largo 2 caselle', 'Entrano i clienti'])
  assert.deepEqual(facts({ ...EXAMPLES.empty, door: 'loading', sides: ['outside', 'back'] }), ['Largo 2 caselle', 'Entra la merce'])
  assert.deepEqual(facts({ sides: ['sales', 'back'] }), ['Larga 1 casella', 'Tra la sala e il retro'])
})

/** I pulsanti di un pezzo, con il motivo di quelli spenti: quello di «Demolisci» si legge a sinistra, sulla sua riga. */
const buttons = (card: string): string[] => [...card.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, about, inside]) => {
  const why = /aria-describedby="([^"]+)"/.exec(about)?.[1]
  return inside.replace(/<span[^>]*data-why.*$/, '').replace(/<[^>]*>/g, '') + (why ? `, spento: ${new RegExp(`id="${why}"[^>]*>([^<]*)<`).exec(card)?.[1]}` : '')
})

test('SC-59, CO-33: un pezzo che si può toccare si dipinge, si sposta e si demolisce; un muro pieno non si sposta; un pezzo che nella fase 1 non si tocca si dipinge e basta', () => {
  const no = { code: 'impossible' } as const
  assert.deepEqual(buttons(actions({ change: null, move: null, remove: null })), ['Dipingi', 'Sposta, gratis', 'Demolisci'])
  assert.deepEqual(buttons(actions({ change: null, move: no, remove: { code: 'wall.closesBuilding' } })), ['Dipingi', 'Demolisci, spento: I muri esterni chiudono l’edificio'])
  assert.deepEqual(buttons(actions({ change: no, move: no, remove: no })), ['Dipingi'])
})

test('SC-59, CO-127: «Cambialo con» ha gli altri pezzi, ognuno con il suo prezzo; il muro è gratis; se non ci si può passare la tessera è spenta e dice perché; un pezzo che non si cambia non ne ha', () => {
  const swaps = (page: WallPage): string => html(<Swaps page={page} />)
  // i prezzi di CO-38: finestra 80 €, finestra grande 200 €, ingresso 400 €
  assert.deepEqual([words(<Swaps page={EXAMPLES.full} />)[0], buttons(swaps(EXAMPLES.full))], ['Cambialo con', ['Murogratis', 'Finestra80 €', 'Finestra grande200 €', 'Ingresso400 €']])
  // quanto torna di quello di adesso si legge fermandoci il mouse, e lo sente chi legge ad alta voce (CO-128): l'80% di 150 € sono 120 €
  assert.match(swaps(EXAMPLES.full), /aria-label="Finestra, 80 €, ti tornano 120 €" title="ti tornano 120 €"/)
  // verso il retro la stessa porta è un portone
  assert.equal(buttons(swaps({ ...EXAMPLES.full, sides: ['back', 'outside'] })).at(-1), 'Portone400 €')
  assert.deepEqual(new Set(buttons(swaps(EXAMPLES.empty)).map((one) => one.split(': ')[1])), new Set(['Serve almeno un ingresso']))
  assert.equal(swaps({ ...EXAMPLES.full, swaps: [] }), '')
})

test('SC-10, CO-32: «Demolisci» spento dice perché, accanto, al posto di quanto tornerebbe', () => {
  assert.ok(words(<div dangerouslySetInnerHTML={{ __html: actions(EXAMPLES.full.can) }} />).includes('Se lo togli ti tornano 120 €'))
  const off = actions(EXAMPLES.empty.can)
  assert.deepEqual([buttons(off).at(-1), off.includes('Se lo togli')], ['Demolisci, spento: Serve almeno un ingresso', false])
  assert.match(off, /<button[^>]*aria-disabled="true"[^>]*>(?:(?!<\/button>).)*Demolisci/)
})

test('SC-45, CO-35: prima di demolire si legge quanto torna, o niente se il pezzo c’era già', () => {
  const ask = (page: WallPage): string[] => words(<RemovalQuestion page={page} />)
  assert.deepEqual(ask({ ...EXAMPLES.full, back: 12_000 }), ['Ti tornano', '+120,00 €'])
  assert.deepEqual(ask(EXAMPLES.empty), ['Non torna niente: c’era già.'])
  assert.match(html(<RemovalQuestion page={EXAMPLES.full} />), /^<div role="group" aria-label="Demolire questo pezzo\?"/)
})

test('SC-64, SC-190, PA-21 e PA-26: dell’insegna si scrive il nome, con quante lettere restano; i due colori si scelgono fra sei, con il nome accanto, e quello dell’altra riga è spento', () => {
  const card = html(<Company page={SIGNS.full} typed={SIGNS.full.name} onType={() => undefined} />)
  // il nome sta nella casella; 24 è il massimo (PA-19)
  assert.match(card, /<input[^>]*aria-label="Nome del negozio"[^>]*value="Supermercato Dell&#x27;Angolo"/)
  assert.deepEqual(card.replace(/<span[^>]*data-why[^>]*>[^<]*<\/span>/g, '').split(/<[^>]*>/).filter(Boolean), ['Insegna', '24 su 24', 'Colore principale', 'Verde', 'Secondo colore', 'Arancio', 'Annulla', 'Fatto'])
  const swatches = [...card.matchAll(/<button[^>]*class="swatch[^>]*>/g)].map(([swatch]) => swatch), named = (which: string): string[] => swatches.filter((swatch) => swatch.includes(which)).map((swatch) => /aria-label="([^"]*)"/.exec(swatch)?.[1] ?? '')
  assert.deepEqual([swatches.length, named('aria-pressed="true"'), named('disabled')], [12, ['Verde', 'Arancio'], ['Arancio, già scelto nell’altra riga', 'Verde, già scelto nell’altra riga']])
})
