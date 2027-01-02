'use client'

import { cn } from 'cn'
import { BrickWall, Hammer, Maximize, ShoppingBasket, Store, UserRound, Wallet } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Notice } from '@/shared/notices'
import type { BarPage } from '@/shared/pages/bar'
import { bars, bell, tablet as tabletTexts } from '@/text'
import { BrokenCard, CardOf } from '../cards/card-of'
import { FinanceSection, FinanceTabs } from '../finance/section'
import { useHeldKeys, useKeys, type HeldKeys } from '../keys'
import { useTexts } from '../language'
import { ManualSection } from '../manual/manual-section'
import { Arriving } from '../notices/arriving'
import { NoticesWindow } from '../notices/notices-window'
import { readHere, withOwn } from '../notices/own'
import { OpeningWindow } from '../opening/opening-window'
import { CameFrom } from '../parts/back'
import { BarButton } from '../parts/bar'
import { BrokenRow, PageGuard } from '../parts/page-guard'
import { Avatar } from '../parts/picture'
import { Tablet } from '../parts/tablet'
import { TopBar } from '../parts/top-bar'
import type { Waiting } from '../parts/waiting'
import { SettingsSection, SettingsTabs } from '../settings/section'
import { BuildSection, BuildSearch } from '../tablet/build-section'
import { ProductTabs } from '../tablet/products/product-tabs'
import { ToCart } from '../tablet/products/to-cart'
import { ProductsSection } from '../tablet/products/products-section'
import { Beside } from './beside'
import { holdsSomething, isInHand, type Now, type Open, type Section } from './controls'
import { useOneClick } from './one-click'
import { useDrawnAhead } from './drawn-ahead'
import { NewLevel, useNewLevel } from './new-level'
import type { OpenShop } from './open-shop'
import { PaintPanel } from './paint-panel'
import { PlacingBar } from './placing-bar'
import { TaskList } from './task-list'
import { ShopContext, useControls, usePage, useShop } from './shop'
import { useShopSounds } from './shop-sounds'
import { isWallInHand, WallsBar } from './walls-bar'

/** Le sezioni del tablet, ognuna con il suo tasto (SC-71): il numero non cambia da una fase all'altra (SC-165). Le impostazioni e il manuale non sono fra queste: si aprono dall'ingranaggio e dal «?». */
const SECTIONS = [
  { id: 'build', key: '1', icon: Hammer }, { id: 'products', key: '2', icon: ShoppingBasket }, { id: 'finance', key: '5', icon: Wallet },
] as const satisfies readonly { id: Section; key: string; icon: unknown }[]

const NONE: readonly Notice[] = []
/** Con il tablet aperto un avviso passa sulla sua tenda, a destra: è l'unico posto dove nessuna pagina ha un pulsante (SC-129). Il tablet sta nel mezzo della finestra. */
const ON_THE_AWNING = 'top-[calc(max(var(--spacing-page-top),50%-512px)-18px)] right-[calc(max(var(--spacing-page-side),50%-936px)+18px)]'
interface ShopViewProps {
  readonly shop: OpenShop
  // come in `GameScreen`
  readonly gamePage?: ReactNode
  readonly accountPage?: ReactNode
  readonly notices?: readonly Notice[]
  readonly onReload?: () => void
  readonly cloud?: ReactNode
}

/** Tutto ciò che sta sopra il negozio: le due barre, i comandi della vista, il tablet, la scheda, ciò che si legge accanto al puntatore. */
export function ShopView({ shop, gamePage, accountPage, notices: given = NONE, onReload, cloud }: ShopViewProps) {
  const { controls } = shop, now = useControls(shop), { open, back, beside } = now, bar = usePage<BarPage>(shop, { page: 'bar' }) ?? null
  const { sections } = useTexts(bars), { notices } = useTexts(bell).words, tablet = open.is === 'tablet', skipping = now.skipping, pause = (on: boolean): void => controls.pause(on), oneClick = useOneClick(controls), own = readHere(given, now.readHere)
  const reached = useNewLevel(bar), { reorderCount } = useTexts(tabletTexts).products.words, toReorder = bar?.toReorder ?? 0
  // quante decisioni aspettano in ogni sezione (SC-33)
  const waiting: Partial<Record<Section, Waiting>> = toReorder > 0 ? { products: { count: toReorder, words: reorderCount({ products: toReorder }) } } : {}
  useDrawnAhead(shop, bar?.level)
  // una partita si apre in pausa (PA-48): finché la barra non risponde vale quella
  useShopSounds(shop.sounds, { skipping: !!skipping, paused: bar?.paused ?? true, tablet }, reached)
  useShopKeys(shop, now, bar, open.is === 'tablet' ? sections.buttons[open.section] : null)
  return (
    <ShopContext value={{ ...shop, bar, reload: onReload }}><Avatar value={bar?.avatar ?? 0}>
      <div className="contents" onClickCapture={oneClick}>
        {/* con il tablet aperto le barre restano dietro, sfocate, e non si usano (SC-70). Mentre il tempo corre non si usa niente (PA-84) */}
        <div inert={tablet || !!skipping} className={cn('pointer-events-none absolute inset-0 *:pointer-events-auto', tablet && 'blur-[7px]')}>
          {/* la pausa si vede (SC-30): un filo chiaro lungo il bordo del negozio */}
          {bar?.paused && <div className="pointer-events-none! absolute inset-0 border-3 border-white/80" />}
          {bar && (
            <div className="pointer-events-none! absolute inset-x-0 top-0">
              <TopBar
                bar={{ ...bar, bell: withOwn(bar.bell, own) }} onBell={() => controls.toggleNotices()} bellOpen={open.is === 'notices'} onBalance={() => controls.go({ to: 'finance', at: { page: 'account', day: null } }, null)} onState={() => controls.toggleOpening()} stateOpen={open.is === 'opening'} onPause={pause}
                cloud={cloud} onSettings={gamePage ? () => controls.openTablet('settings') : undefined} onManual={() => controls.openManual(null)}
              />
            </div>
          )}
          {bar?.isNew && <Begin paused={bar.paused} behind={WINDOWS.includes(open.is)} />}
          {!tablet && <NewLevel reached={reached} />}
          <ViewButtons wallsUp={now.wallsUp} outside={now.outside} />
          {/* in mezzo (SC-28); la barra della posa è più larga, e nelle finestre strette si sposta un poco per lasciare liberi i comandi della vista. Compare già al suo posto, e una scheda che si apre o si chiude non la muove: i tasti restano sotto il puntatore */}
          <div className={cn('pointer-events-none! absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 *:pointer-events-auto', (isInHand(open) || isWallInHand(open)) && 'pr-3.5 pl-52 min-[1400px]:pr-52')}>
            {!tablet && <PageGuard instead={(retry) => <BrokenRow onRetry={retry} />}><TaskList /></PageGuard>}
            {isInHand(open) ? <PlacingBar open={open} grid={now.grid} /> : isWallInHand(open) ? <WallsBar open={open} grid={now.grid} /> : (
              <nav className="mb-3.5 flex gap-2.5">
                {SECTIONS.map(({ id, icon }) => <BarButton key={id} icon={icon} waiting={waiting[id]} onClick={() => controls.openTablet(id)} className="min-h-12.5 gap-2.5 rounded-2xl px-5 text-lg [--thick:6px]">{sections.buttons[id]}</BarButton>)}
              </nav>
            )}
          </div>
        </div>
        <CameFrom value={back === null ? null : { name: back, go: () => controls.back() }}>
          {open.is === 'card' && (
            <CardPlace key={typeof open.of === 'object' ? JSON.stringify(open.of) : open.of}>
              <PageGuard instead={(retry) => <BrokenCard of={open.of} onRetry={retry} />}><CardOf of={open.of} shelf={open.shelf} /></PageGuard>
            </CardPlace>
          )}
          {open.is === 'painting' && <CardPlace key="paint"><PaintPanel open={open} /></CardPlace>}
          {open.is === 'tablet' && (
            <Tablet
              bar={bar} onPause={pause} open={open.section} name={sections.buttons[open.section]}
              sections={SECTIONS.map(({ id, icon }) => ({ id, icon, name: sections.buttons[id], waiting: waiting[id] }))}
              onSection={(section) => controls.openTablet(section)} onClose={() => controls.close()} news={<NewLevel inTablet reached={reached} />} first={open.section === 'products' && <ToCart className="top-10 left-4" />}
              pages={{ build: <BuildSearch />, products: <ProductTabs />, finance: <FinanceTabs />, settings: <SettingsTabs account={!!accountPage} />, manual: null }[open.section]}
            >
              <PageGuard key={open.section}>{{ build: <BuildSection />, products: <ProductsSection />, finance: <FinanceSection />, settings: <SettingsSection game={gamePage} account={accountPage} />, manual: <ManualSection /> }[open.section]}</PageGuard>
            </Tablet>
          )}
        </CameFrom>
        {/* sotto la campana: la finestrella, e sotto di lei la riga di ciò che è appena successo. Con il tablet aperto la riga sta sulla tenda (SC-129) */}
        {bar && (
          <div className={cn('pointer-events-none absolute flex flex-col gap-2', tablet ? ON_THE_AWNING : 'top-15 bottom-50 left-3.5 items-start low:top-13')}>
            {open.is === 'notices' && <NoticesWindow week={open.week} own={own} />}
            <PageGuard instead={() => null}><Arriving own={given} fresh={bar.bell.fresh} thin={tablet} from={open.is === 'tablet' ? sections.buttons[open.section] : open.is === 'notices' ? notices : null} /></PageGuard>
          </div>
        )}
        {/* come la scheda: in una finestra stretta finisce sopra i pulsanti in basso (SC-28) */}
        {open.is === 'opening' && <div className="pointer-events-none absolute top-15 right-3.5 bottom-4 flex flex-col items-end low:top-13 max-[1400px]:bottom-20"><PageGuard><OpeningWindow show={open.show} skipping={skipping} /></PageGuard></div>}
        {/* sopra la scheda e il tablet: il rifiuto di un pulsante si legge lì (SC-39). Ciò che si dice nel negozio, con il tablet aperto, non si legge */}
        {beside && (!tablet || (beside.is === 'refusal' && beside.above)) && <Beside words={beside} open={open} />}
      </div>
    </Avatar></ShopContext>
  )
}

/** Le finestre: ciò che si apre sopra il negozio. Con una cosa in mano invece il negozio è ancora lì, da guardare. */
const WINDOWS: readonly Open['is'][] = ['tablet', 'card', 'notices', 'opening', 'painting']
/** In una partita mai cominciata, sotto la barra (SC-30): dopo «Continua» basta «In pausa». Con una finestra aperta aspetta che si chiuda. */
function Begin({ paused, behind }: { readonly paused: boolean; readonly behind: boolean }) {
  const { begin } = useTexts(bars).top.words
  return paused && !behind && (
    // in mezzo; in una finestra stretta un poco più a destra, dove finisce la riga di ciò che è appena successo (SC-129)
    <div className="pointer-events-none! absolute inset-x-0 top-15 flex before:min-w-[calc(var(--spacing-notices)+26px)] before:flex-1 after:flex-1 low:top-13">
      <p className="on-bar shrink-0 rounded-[13px] px-4 py-1.5 font-semibold">{begin}</p>
    </div>
  )
}

/** I comandi della vista, in basso a sinistra (SC-34). Piani e percorsi arrivano con la fase 4. */
function ViewButtons({ wallsUp, outside }: { readonly wallsUp: boolean; readonly outside: boolean }) {
  const { controls } = useShop(), { buttons } = useTexts(bars).view
  return (
    <div className="absolute bottom-3.5 left-3.5 flex flex-col gap-2 [&_span]:whitespace-nowrap">
      <BarButton icon={BrickWall} on={wallsUp} onClick={() => controls.toggleWalls()}>{buttons.walls}</BarButton>
      <BarButton icon={Store} on={outside} onClick={() => controls.toggleOutside()}>{buttons.outside}</BarButton>
      <BarButton icon={UserRound} onClick={() => controls.flyTo('owner')}>{buttons.owner}</BarButton>
      <BarButton icon={Maximize} onClick={() => controls.flyTo('all')}>{buttons.all}</BarButton>
    </div>
  )
}

/** La scheda, o «Dipingi» (SC-51), sta a destra, sotto la barra in alto (SC-02). Finché c'è, il negozio mette ciò che si guarda nel mezzo di quello che resta. Nelle finestre strette finisce sopra i pulsanti in basso, che stanno nel mezzo: se no coprirebbe «Finanze». */
function CardPlace({ children }: { readonly children: ReactNode }) {
  const { controls } = useShop(), place = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!place.current) return
    const watcher = new ResizeObserver(([{ contentRect }]) => controls.covered(contentRect.width ? contentRect.width + 14 : 0))
    watcher.observe(place.current)
    return () => {
      watcher.disconnect()
      controls.covered(0)
    }
  }, [controls])
  return (
    <div className="pointer-events-none absolute top-15 right-3.5 bottom-4 low:top-13 max-[1400px]:bottom-20">
      <div ref={place} className="flex max-h-full *:pointer-events-auto">{children}</div>
    </div>
  )
}

/** I tasti che valgono finché restano giù: spostano e girano la vista (SC-165). Per gli americani «+» sta sopra «=», e vuole Maiusc. */
const STEERING: Readonly<Record<'right' | 'ahead' | 'turn' | 'closer', readonly [plus: readonly string[], minus: readonly string[]]>> = {
  right: [['d', 'arrowright'], ['a', 'arrowleft']],
  ahead: [['w', 'arrowup'], ['s', 'arrowdown']],
  turn: [['e'], ['q']],
  closer: [['+', '='], ['-']],
}
const STEERS: ReadonlySet<string> = new Set(Object.values(STEERING).flat(2))
function steering(held: HeldKeys): Record<keyof typeof STEERING, number> {
  const along = ([plus, minus]: (typeof STEERING)['right']): number => Number(plus.some((key) => held.has(key))) - Number(minus.some((key) => held.has(key)))
  return { right: along(STEERING.right), ahead: along(STEERING.ahead), turn: along(STEERING.turn), closer: along(STEERING.closer) }
}

/** I tasti del negozio (SC-165). Con il tablet aperto quelli della vista tacciono (SC-166); la pausa vale sempre (PA-45). `section`: la sezione aperta, a cui dal manuale si torna. */
function useShopKeys({ controls }: OpenShop, { open }: Now, bar: BarPage | null, section: string | null): void {
  const tablet = open.is === 'tablet'
  useKeys('panel', ({ key }) => key === 'Escape' && controls.close())
  useKeys('shop', ({ key, repeat }) => {
    const name = key.toLowerCase(), action = {
      // una partita si apre sempre ferma (PA-48): se la barra non è ancora arrivata, Spazio la fa partire
      ' ': () => controls.pause(bar?.paused === false),
      ...Object.fromEntries(SECTIONS.map((section) => [section.key, () => controls.openTablet(section.id)])),
      n: () => controls.toggleNotices(),
      // con qualcosa in mano si sta scegliendo un posto: un tasto non lo toglie
      o: () => { if (!holdsSomething(open)) controls.toggleOpening() },
      h: () => { if (!holdsSomething(open)) controls.openManual(section) },
      ...(tablet ? {} : { 0: () => controls.flyTo('all'), p: () => controls.flyTo('owner'), m: () => controls.toggleWalls(), v: () => controls.toggleOutside(), g: () => controls.toggleGrid() }),
      ...(isInHand(open) ? { r: () => controls.turn() } : {}),
    }[name]
    // un tasto tenuto giù vale una volta: Spazio non accende e spegne la pausa di continuo
    if (action && !repeat) action()
    return !!action || (!tablet && STEERS.has(name))
  })
  useHeldKeys(!tablet, (held) => controls.steer(steering(held)))
}
