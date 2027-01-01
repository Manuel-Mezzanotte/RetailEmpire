// La campana del negozio finto (docs/tecnica/regole.md, 10): che cosa non va adesso, confrontato con gli avvisi aperti. Si rifà a ogni
// minuto e dopo ogni comando. Tre avvisi raccontano invece una cosa successa: li apre chi la fa succedere, e il confronto non li tocca.
import { DAY, HOUR, MINUTE, PAPER_BAGS, getFurniture, getGoods, minutes, misfit } from '../../catalog'
import { lot } from '../../shared/basics'
import type { CatalogId, Id, Slot, Time } from '../../shared/basics'
import type { Notice, NoticeCode, NoticeData, NoticeLevel, Remedy } from '../../shared/notices'
import type { Bell as InBar } from '../../shared/pages/bar'
import { OWNER, cratesOf, isCheckout, isRack, labelOf, named, type FakeShop, type Piece, type Script } from './shop'
import { Stores, inBack, whereIs } from './stores'
import { isBringing } from './work'

/** Un avviso senza la sua storia: che cosa dice, e dove porta. */
type News = Pick<Notice, 'code' | 'level' | 'about' | 'data' | 'goTo'>
const LEVELS: readonly NoticeLevel[] = ['urgent', 'warning', 'info']
const EVENTS: readonly NoticeCode[] = ['day.closed', 'delivery.arrived', 'furniture.ready']
/** Quanto restano quelli finiti (SC-130); entro quanto si riapre lo stesso (SC-125); per quanto uno è appena arrivato (formati.md, 6). */
const KEPT = 7 * DAY, AGAIN = HOUR, FRESH = minutes(5)
/** Da quanto manca ciò che manca già quando il negozio finto comincia. */
const BEFORE = minutes(20)
/** Con quante buste, o meno, una cassa avverte (ME-112). */
const FEW_BAGS = 50
const DOCK: Notice['goTo'] = { cell: lot(18, 9), page: { page: 'dock' } }

/** `data` ha i campi di quel codice, e nessun altro. */
const news = <Code extends NoticeCode>(code: Code, level: NoticeLevel, about: News['about'], data: NoticeData[Code], goTo: Notice['goTo']): News =>
  ({ code, level, about, data: { ...data }, goTo })

/** Se non c'è niente da sistemare, letto vuol dire anche risolto (SC-126). */
const isJustNews = ({ code, data }: Notice): boolean => EVENTS.includes(code) && data.then !== 'product'
const isGone = (notice: Notice): boolean => notice.until !== null

export class Bell {
  private all: readonly Notice[] = []

  /** All'inizio: ciò che manca già non manca da adesso. Se no, a ogni apertura passerebbe sotto la campana come se fosse appena successo. */
  open(shop: FakeShop): void {
    this.check(shop)
    this.all = this.all.map((notice) => ({ ...notice, since: shop.now - BEFORE }))
  }
  *watch(shop: FakeShop): Script {
    for (;;) {
      this.check(shop)
      yield MINUTE
    }
  }
  /** Un problema, un avviso: se cambia si aggiorna, se passa si chiude, se torna presto si riapre lo stesso (SC-125). */
  check(shop: FakeShop): void {
    const { now } = shop, troubles = troublesOf(shop)
    for (const trouble of troubles) {
      const old = this.all.find((one) => isAbout(one, trouble) && (one.until === null || now - one.until <= AGAIN))
      if (old) this.change(old, { ...trouble, until: null })
      else this.add(shop, trouble)
    }
    for (const notice of this.all) if (!isGone(notice) && isOver(shop, notice, troubles)) this.change(notice, { until: now })
    this.all = this.all.filter(({ code, since, until }) => (until ?? (EVENTS.includes(code) ? since : now)) > now - KEPT)
  }

  /** Un arredo appena montato (CO-63). Il suo pacco non c'è più, e il suo avviso si chiude subito. */
  ready(shop: FakeShop, piece: Piece): void {
    const { id, model } = piece.look, then = isCheckout(model) ? 'serve' : isRack(model) ? 'store' : 'product'
    this.add(shop, news('furniture.ready', 'info', id, { furniture: named(piece), then }, { furniture: id }))
    this.check(shop)
  }
  /** I colli scesi adesso: un avviso solo al giorno, che dice l'ultima consegna e torna da leggere (SC-131); `more`: scendono da un camion che era già lì. E ciò che era in viaggio ora è nel retro. */
  delivered(shop: FakeShop, down: NoticeData['delivery.arrived'], more: boolean): void {
    const today = this.all.find(({ code, since }) => code === 'delivery.arrived' && Math.floor(since / DAY) === Math.floor(shop.now / DAY))
    if (today && !more) this.change(today, { since: shop.now, until: null, read: false, data: down })
    else if (today) {
      const { crates, stockroom, dock } = today.data as unknown as NoticeData['delivery.arrived']
      this.change(today, { until: null, read: false, data: { crates: crates + down.crates, stockroom: stockroom + down.stockroom, dock: dock + down.dock } })
    } else this.add(shop, news('delivery.arrived', 'info', null, down, { page: { page: 'stockroom' } }))
    this.check(shop)
  }
  read({ now }: FakeShop, notices: readonly Id[]): void {
    for (const notice of this.all) if (notices.includes(notice.id)) this.change(notice, { read: true, ...(isJustNews(notice) && !isGone(notice) ? { until: now } : {}) })
  }

  /** Quelli da sistemare o da leggere; con `week` anche quelli risolti negli ultimi sette giorni. I più gravi per primi, poi i più recenti (SC-124). */
  list(week: boolean): readonly Notice[] {
    return this.all.filter((notice) => week || !isGone(notice)).toSorted((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || b.since - a.since)
  }
  /** Quella della barra. `minute`: l'inizio del minuto che si legge, così cambia insieme a lui. Qui un avviso non cambia livello: di nuovo ha solo la nascita. */
  inBar(minute: Time): InBar {
    const open = this.list(false), unread = open.filter(({ read }) => !read)
    return { unread: unread.length, worst: open[0]?.level ?? null, fresh: unread.filter(({ level, since }) => level !== 'info' && since > minute - FRESH) }
  }

  private add(shop: FakeShop, its: News): void {
    this.all = [{ id: shop.newId(), ...its, since: shop.now, until: null, read: false }, ...this.all]
  }
  private change(old: Notice, now: Partial<Notice>): void { this.all = this.all.map((one) => (one === old ? { ...old, ...now } : one)) }
}

/** Codice e cosa: un avviso solo (SC-125). */
const isAbout = (a: Pick<Notice, 'code' | 'about'>, b: Pick<Notice, 'code' | 'about'>): boolean => a.code === b.code && a.about === b.about
function isOver(shop: FakeShop, notice: Notice, troubles: readonly News[]): boolean {
  if (!EVENTS.includes(notice.code)) return !troubles.some((trouble) => isAbout(trouble, notice))
  if (notice.code !== 'furniture.ready') return false
  // un arredo pronto: finché c'è, e finché non ha nemmeno un cartellino
  const piece = shop.byId(notice.about)
  return !piece || (notice.data.then === 'product' && piece.look.shelves.some((shelf) => labelOf(shelf) !== null))
}

// ---------------------------------------------------------------- che cosa non va adesso (SC-131)

function troublesOf(shop: FakeShop): News[] {
  const pieces = [...shop.pieces.values()], ready = pieces.filter(({ look }) => look.state === 'ready'), held = shop.deliveries.filter(({ waits }) => waits)
  const crates = held.flatMap(({ goods }) => goods).reduce((sum, { product, units }) => sum + cratesOf(product, units), 0), left = leftOnDock(shop, ready)
  return [
    ...unserved(shop), ...ready.filter(({ look }) => isCheckout(look.model)).flatMap((piece) => fewBags(shop, piece)),
    ...nothingToSell(shop), ...shop.ended().map((product) => missing(shop, product)),
    ...(left ? [news('stockroom.full', 'warning', null, { crates: left }, DOCK)] : []),
    ...(crates ? [news('truck.holding', 'warning', null, { crates }, DOCK)] : []),
    ...pieces.filter(({ look }) => look.state === 'parcel').map((piece) => news('parcel.arrived', 'info', piece.look.id, { furniture: named(piece) }, { furniture: piece.look.id })),
  ]
}

function unserved(shop: FakeShop): News[] {
  const furniture = named(shop.piece(shop.checkout))
  return shop.isUnserved ? [news('checkout.unserved', 'warning', furniture.id, { furniture, waiting: shop.line.length }, { furniture: furniture.id })] : []
}
function fewBags(shop: FakeShop, piece: Piece): News[] {
  const furniture = named(piece), [{ units }] = piece.look.shelves, remedy = remedyFor(shop, PAPER_BAGS, piece.slot)
  if (units > FEW_BAGS) return []
  return [news('checkout.bags', 'warning', furniture.id, { furniture, units, ...remedy }, isNowhere(shop, PAPER_BAGS) ? toPage(PAPER_BAGS) : { furniture: furniture.id })]
}
function nothingToSell(shop: FakeShop): News[] {
  if (shop.onSale(OWNER).some(({ units }) => units > 0)) return []
  const first = shop.shelves(OWNER).map(({ slot }) => shop.piece(slot).look).find(({ model }) => !isCheckout(model))
  return [news('shop.nothingToSell', 'warning', null, {}, first ? { furniture: first.id } : { page: { page: 'build' } })]
}
function missing(shop: FakeShop, product: CatalogId): News {
  const at = shop.shelves(OWNER).find(({ label }) => label === product)
  return news('product.missing', 'warning', product, remedyFor(shop, product), !at || isNowhere(shop, product) ? toPage(product) : { furniture: shop.piece(at.slot).look.id })
}
const toPage = (product: CatalogId): Notice['goTo'] => ({ page: { page: 'product', of: product } })
const isNowhere = (shop: FakeShop, product: CatalogId): boolean => Object.values(whereIs(shop, product)).every((units) => units === 0)

/** Come si rimedia: il primo che vale. `slot`: conta solo chi porta la merce lì. */
function remedyFor(shop: FakeShop, product: CatalogId, slot?: Slot): Remedy {
  if (isBringing(shop, product, slot)) return { then: 'coming' }
  if (inBack(shop, product) > 0) return { then: 'restock' }
  const next = shop.deliveries.find(({ goods }) => goods.some((one) => one.product === product))
  return next ? { then: 'arrives', at: next.arrives } : { then: 'order' }
}
/** I colli rimasti allo scarico perché nei moduli non c'è posto: quelli che in uno vuoto ci starebbero (ME-36). */
function leftOnDock(shop: FakeShop, ready: readonly Piece[]): number {
  const racks = ready.filter(({ look }) => isRack(look.model)).map(({ look }) => getFurniture(look.model)), stores = Stores.of(shop)
  return shop.dock.filter((crate) => crate && racks.some((rack) => !misfit(rack, getGoods(crate.product))) && !stores.roomInside(crate.product, crate.units)).length
}
