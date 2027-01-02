// I pulsanti che danno un lavoro al proprietario, quando quel lavoro aspetta già o la lista è piena (capitolo 8, SC-58; capitolo 1, PA-128).
// Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CheckoutPage } from '@/shared/pages/checkout'
import type { DockPage } from '@/shared/pages/dock'
import type { ShelfCard } from '@/shared/pages/furniture'
import type { OwnerPage } from '@/shared/pages/owner'
import type { Reason } from '@/shared/reasons'
import { Store } from '@/ui/cards/at-dock'
import { CheckoutActions, layoutOf } from '@/ui/cards/checkout-actions'
import { Now } from '@/ui/cards/owner-card'
import { ShelfActions } from '@/ui/cards/shelf-actions'
import { CommandButton } from '@/ui/game/command-button'
import { ShopContext, type ShownShop } from '@/ui/game/shop'

/** Le miniature qui non si disegnano: del negozio guardano solo i colori. */
const SHOP = { company: { main: 27, second: 24 } } as ShownShop
const LISTED: Reason = { code: 'work.listed' }, FULL: Reason = { code: 'work.full' }
/**
 * I pulsanti, con come si chiamano per chi legge ad alta voce se è diverso, e poi i motivi che si vedono. Una tessera spenta il suo motivo non lo
 * scrive: lo dice a chi ci ferma il mouse, e a chi legge ad alta voce (SC-10). Qui sta fra parentesi quadre.
 */
function read(card: ReactElement): { readonly buttons: readonly string[]; readonly why: readonly string[] } {
  const html = renderToStaticMarkup(<ShopContext value={SHOP}>{card}</ShopContext>)
  const buttons = [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, about, inside]) => {
    const [, hidden] = /<span[^>]*data-why[^>]*hidden[^>]*>([^<]*)<\/span>/.exec(inside) ?? [], text = inside.replace(/<span[^>]*data-why.*$/, '').replace(/<[^>]*>/g, '')
    const label = /aria-label="([^"]*)"/.exec(about)?.[1], title = /title="([^"]*)"/.exec(about)?.[1]
    if (hidden) assert.equal(title, hidden, `«${text}»: chi ci ferma il mouse legge un’altra cosa`)
    return `${label && label !== text ? `${text} (${label})` : text}${/aria-disabled="true"/.test(about) ? ', spento' : ''}${hidden ? ` [${hidden}]` : ''}`
  })
  // i posti tenuti per una frase non si vedono: restano fuori, perché il testo sta in un attributo
  return { buttons, why: html.replace(/<button.*?<\/button>/g, '').replace(/<[^>]*>/g, '|').split('|').filter((text) => text.trim()) }
}

const shelf = (restock: Reason | null, takeBack: Reason | null): ShelfCard => ({ product: 'butter', label: 'butter', units: 3, holds: 20, missing: false, can: { restock, assign: null, free: null, takeBack } })
const onShelf = (restock: Reason | null, takeBack: Reason | null) => <ShelfActions page={{ id: 7, model: 'wall-shelf-small', number: 1, shelves: [shelf(restock, takeBack)] }} chosen={[1]} onAssign={() => undefined} takesFocus={false} />
const till = (serve: Reason | null, restock: Reason | null, missing = false): CheckoutPage => ({
  page: 'checkout', at: 0, id: 1, model: 'checkout-compact', number: 1, says: { code: 'nothing.missing' }, coming: false, serves: null, waiting: 2, line: [7, 4], waited: null, receipts: 0, paid: 60_000, resale: 18_000,
  shelves: [{ product: 'paper-bags', label: 'paper-bags', units: missing ? 0 : 40, holds: 500, missing, can: { restock, assign: { code: 'impossible' }, free: { code: 'impossible' }, takeBack: { code: 'impossible' } } }], can: { serve, move: null, sell: null, replace: null },
})
const checkout = (...how: Parameters<typeof till>) => <CheckoutActions page={till(...how)} layout={layoutOf(till(...how), null)} />
const dock = (store: Reason | null) => <Store page={{ page: 'dock', at: 0, crates: [], coming: false, can: { store } } as unknown as DockPage} />

test('SC-58: un lavoro che aspetta già si legge sul suo pulsante, spento, al posto del nome; accanto non c’è un motivo, e gli altri restano accesi', () => {
  assert.deepEqual(read(onShelf(LISTED, null)), { buttons: ['In lista (Rifornisci: In lista), spento', 'Cambia prodotto', 'Riporta in magazzino'], why: [] })
  assert.deepEqual(read(onShelf(null, LISTED)), { buttons: ['Rifornisci', 'Cambia prodotto', 'In lista (Riporta in magazzino: In lista), spento [In lista]'], why: [] })
  assert.deepEqual(read(checkout(LISTED, null)), { buttons: ['In lista (Servi: In lista), spento', 'Rifornisci'], why: [] })
  assert.deepEqual(read(checkout(null, LISTED)), { buttons: ['Servi', 'In lista (Rifornisci: In lista), spento [In lista]'], why: [] })
  assert.deepEqual(read(dock(LISTED)), { buttons: ['In lista (Porta in magazzino: In lista), spento'], why: [] })
  // «Monta», come ogni pulsante che scrive il motivo accanto a sé
  assert.deepEqual(read(<CommandButton command={{ do: 'owner.work', work: { kind: 'build', furniture: 9 } }} can={LISTED}>Monta</CommandButton>), { buttons: ['In lista (Monta: In lista), spento'], why: [] })
})

test('PA-128: con dieci lavori in attesa il pulsante tiene il suo nome, è spento e si legge «La lista è piena»', () => {
  assert.deepEqual(read(onShelf(FULL, FULL)), { buttons: ['Rifornisci, spento', 'Cambia prodotto', 'Riporta in magazzino, spento [La lista è piena]'], why: ['La lista è piena'] })
  assert.deepEqual(read(checkout(FULL, FULL)), { buttons: ['Servi, spento', 'Rifornisci, spento [La lista è piena]'], why: ['La lista è piena'] })
  assert.deepEqual(read(dock(FULL)), { buttons: ['Porta in magazzino, spento'], why: ['La lista è piena'] })
})

test('SC-59, CL-160: con la fila e senza buste il pulsante blu è uno solo, «Rifornisci»; «Servi» sta in fila con gli altri', () => {
  const blue = (card: ReactElement): string[] => [...renderToStaticMarkup(<ShopContext value={SHOP}>{card}</ShopContext>).matchAll(/<button([^>]*)>(.*?)<\/button>/g)]
    .filter(([, about]) => / class="(?:[^"]* )?main /.test(about)).map(([, , inside]) => inside.replace(/<[^>]*>/g, ''))
  assert.deepEqual(blue(checkout(null, null)), ['Servi'])
  assert.deepEqual(blue(checkout(null, null, true)), ['Rifornisci'])
  assert.deepEqual(read(checkout(null, null, true)).buttons, ['Rifornisci', 'Servi'])
})

test('SC-57, SC-59: premendo «Servi» in una cassa senza fila le tessere restano dove sono, e «Servi» si spegne', () => {
  const alone = { ...till(null, null), waiting: 0, line: [] }, going = { ...alone, serves: 'going', can: { ...alone.can, serve: { code: 'impossible' } } } as const, layout = layoutOf(alone, null)
  assert.deepEqual(read(<CheckoutActions page={alone} layout={layout} />), { buttons: ['Servi', 'Rifornisci'], why: [] })
  assert.deepEqual(read(<CheckoutActions page={going} layout={layoutOf(going, layout)} />), { buttons: ['Servi, spento [Ci stai andando.]', 'Rifornisci'], why: [] })
  // aprendola mentre si serve già «Servi» non c'è; e quello blu, una volta comparso, tiene il suo posto anche senza la fila
  assert.deepEqual([layoutOf(going, null), layoutOf(going, layoutOf(till(null, null), null))], [{ blue: null, tiles: ['restock'] }, { blue: 'serve', tiles: ['restock'] }])
})

test('SC-59: se le buste arrivano mentre i pulsanti sono fermi sotto il mouse, il blu resta «Rifornisci» e «Servi» è uno solo', () => {
  const layout = layoutOf(till(null, null, true), null), refilled = till(null, null)
  assert.deepEqual(read(<CheckoutActions page={refilled} layout={layout} />).buttons, ['Rifornisci', 'Servi'])
  // e appena il mouse se ne va tocca a «Servi»
  assert.deepEqual(layoutOf(refilled, layout), { blue: 'serve', tiles: ['restock'] })
})

test('SC-59 e ME-58: di ogni collo che ha in mano si legge che cos’è e quanti pezzi sono; quando sono due ognuno ha la sua tessera', () => {
  const now = (...holds: OwnerPage['holds']): readonly string[] => read(<Now page={{ page: 'owner', at: 0, says: { code: 'owner.idle' }, holds, can: { stop: null, putBack: null } }} />).why.map((text) => text.trim())
  const milk = { product: 'fresh-milk', units: 8 }, pasta = { product: 'spaghetti', units: 20 }, idle = 'Non stai facendo niente'
  assert.deepEqual(now(), [idle, 'Mani vuote'])
  assert.deepEqual(now(milk), [idle, 'Latte fresco', '8 pezzi', 'in mano'])
  // anche due uguali restano due
  assert.deepEqual(now(pasta, milk), [idle, 'Spaghetti', '20 pezzi', 'in mano', 'Latte fresco', '8 pezzi', 'in mano'])
  assert.deepEqual(now(pasta, pasta), [idle, 'Spaghetti', '20 pezzi', 'in mano', 'Spaghetti', '20 pezzi', 'in mano'])
})
