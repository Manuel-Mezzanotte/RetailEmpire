// Il negozio finto senza il filo, per le prove: si comanda e si manda avanti a mano, un decimo di minuto alla volta.
import assert from 'node:assert/strict'
import { getFurniture } from '@/catalog'
import { lot } from '@/shared/basics'
import type { CatalogId, Id, Slot } from '@/shared/basics'
import type { Command, OwnerWork } from '@/shared/commands'
import { ACTION, readSegments, type Change, type FurnitureLook, type Segment } from '@/shared/frame'
import type { PageBase, PageRequest } from '@/shared/pages'
import type { NoticesPage } from '@/shared/pages/notices'
import type { Notice, NoticeCode } from '@/shared/notices'
import { FakeShop, readPage, type FakeGame } from '@/stand-in/rules'
import { GAME } from './fake-wire'

export const MINUTE = 1000, HOUR = 60 * MINUTE, DAY = 24 * HOUR
export const newShop = (beginning: Partial<FakeGame> = {}): FakeShop => new FakeShop({ ...GAME, ...beginning })
export const HIDDEN = { code: 'impossible' }

/** Una pagina com'è adesso. */
export const ask = <Page extends PageBase>(shop: FakeShop, page: string, more: Omit<PageRequest, 'page'> = {}): Page => {
  const read = readPage(shop, { page, ...more })
  assert.ok(read, `la pagina «${page}» non c’è più`)
  return read as Page
}
export const idAt = (shop: FakeShop, slot: Slot): Id => shop.piece(slot).look.id
/** Un comando che deve riuscire. Rende l'id di ciò che è nato. */
export function does(shop: FakeShop, command: Command): Id {
  const reply = shop.apply(command)
  assert.ok(reply.ok, `${command.do}: ${reply.ok ? '' : reply.why.code}`)
  return reply.made ?? 0
}
export const works = (shop: FakeShop, work: OwnerWork): Id => does(shop, { do: 'owner.work', work })
/** Al posto di quello in corso: il lavoro nuovo passa davanti a tutti, e quello di prima si toglie. */
export function instead(shop: FakeShop, work: OwnerWork): void {
  const before = shop.list[0].id
  works(shop, work)
  does(shop, { do: 'owner.sort', task: shop.list[shop.list.length - 1].id, before })
  does(shop, { do: 'owner.drop', task: before })
}
/** Compra un arredo in mezzo alla sala, e aspetta che sia un pacco. */
export function parcelAt(shop: FakeShop, model: CatalogId, col = 12, row = 5): Id {
  const id = does(shop, { do: 'furniture.buy', model, place: { ...lot(col, row), facing: 2 }, cost: getFurniture(model).price })
  run(shop, 30)
  assert.equal(shop.byId(id)?.look.state, 'parcel')
  return id
}

/** Le caselle occupate da un arredo: «row col». */
export function blockOf({ place: { col, row, facing }, model }: Pick<FurnitureLook, 'place' | 'model'>): string[] {
  const { width, depth } = getFurniture(model), [wide, deep] = facing % 2 ? [depth, width] : [width, depth]
  return Array.from({ length: wide * deep }, (_, i) => `${row + Math.floor(i / wide)} ${col + (i % wide)}`)
}

export interface News { readonly changes: readonly Change[]; readonly segments: readonly Segment[] }
/** Porta avanti il negozio come fa il filo, e rende tutte le novità. Si ferma prima se `until` dice di sì. */
export function run(shop: FakeShop, minutes: number, until: () => boolean = () => false): News {
  const changes: Change[] = [], segments: Segment[] = []
  for (const end = shop.now + minutes * MINUTE; shop.now < end && !until();) {
    shop.advance(shop.now + 100)
    const news = shop.takeFrame()
    changes.push(...news.changes)
    segments.push(...readSegments(news))
  }
  return { changes, segments }
}
/** Aspetta che una cosa succeda, al massimo `minutes`; se non succede la prova cade. */
export function runUntil(shop: FakeShop, what: string, is: () => boolean, minutes = 120): News {
  const news = run(shop, minutes, is)
  assert.ok(is(), `in ${minutes} minuti non succede: ${what}`)
  return news
}
export const untilIdle = (shop: FakeShop): News => runUntil(shop, 'il proprietario finisce', () => shop.work === null)

/** I gesti del proprietario, senza i passi: che cosa fa, per quanti minuti, se posa, su quale arredo, a quale ripiano o posto dello scarico, con quanti pezzi. */
export const gestures = ({ segments }: News) => segments.filter(({ who, action }) => who === 0 && action !== ACTION.walk && action !== ACTION.idle && action !== ACTION.scan)
  .map(({ action, start, end, puts, furniture, shelf, units }) => ({ action, lasts: Math.round((end - start) * 100) / 100, puts, furniture, shelf, units }))

export const allNotices = (shop: FakeShop): readonly Notice[] => ask<NoticesPage>(shop, 'notices', { show: 'week' }).notices
/** Un avviso con quel codice, anche se è già risolto. */
export const noticeOf = (shop: FakeShop, code: NoticeCode): Notice | undefined => allNotices(shop).find((one) => one.code === code)
