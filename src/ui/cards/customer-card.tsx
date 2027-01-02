'use client'

import type { Id } from '@/shared/basics'
import type { CustomerPage } from '@/shared/pages/customer'
import { cards, format } from '@/text'
import { Cutout } from '../game/miniature'
import { useLanguage, useTexts } from '../language'
import { Picture } from '../parts/picture'
import { Tile } from '../parts/tile'
import { Frame, useCardPage } from './frame'
import { FullName } from './full-name'
import { Shopper } from './shopper'
import { VisitCard } from './visit-card'

/**
 * La scheda di un cliente (SC-65). Resta su di lui anche se si muove (SC-36), e si chiude quando esce dal lotto. Chi era già nel lotto in una
 * partita della fase 1 non ha una visita da raccontare: di lui si legge solo l'inventario.
 */
export function CustomerCard({ of }: { readonly of: Id }) {
  const page = useCardPage<CustomerPage>({ page: 'customer', of }), { words } = useTexts(cards).customer
  if (!page) return null
  return page.visit ? <VisitCard page={page} visit={page.visit} /> : <Frame of={{ person: of }} name={words.name}><Inventory page={page} /></Frame>
}

/** Una fila di tessere è alta così anche se non ha preso niente: con il primo prodotto la scheda non salta. */
const ROW = 'min-h-35 low:min-h-27.5'
/**
 * Chi è, quanto spende, e che cosa ha preso: non si vede da nessun'altra parte (decisione 64). Un prodotto in più va in fondo, quindi il nome
 * che si sta per cliccare resta dov'è.
 */
export function Inventory({ page: { look, person, goods, total } }: { readonly page: Pick<CustomerPage, 'look' | 'person' | 'goods' | 'total'> }) {
  const { words } = useTexts(cards).customer, { fullMoney, count } = format[useLanguage()]
  return (
    <>
      <Tile className="grid grid-cols-[132px_minmax(0,1fr)] items-center gap-4 p-2 pr-4 leading-[1.15]">
        <Picture className="h-33 low:h-24"><Shopper look={look} person={person} height="108%" className="bottom-0" /></Picture>
        <div>
          <span className="block text-lg leading-[1.15] text-muted-foreground">{words.total}</span>
          <b className="strong block text-[46px] leading-[1.05] tracking-[-0.03em] low:text-[38px]">{fullMoney(total)}</b>
        </div>
      </Tile>
      {goods.length === 0
        ? <Tile className={`grid place-items-center px-4 text-lg text-muted-foreground ${ROW}`}>{words.nothing}</Tile>
        : (
          <ul className="grid grid-cols-3 gap-2.5 low:gap-2">
            {goods.map(({ product, units, cost }, index) => (
              <li key={index} className={`tile p-1.75 pb-2.5 text-center leading-tight low:pb-1.5 ${ROW}`}>
                <Picture className="mb-1.75 h-18.5 low:mb-1 low:h-13"><Cutout model={product} /></Picture>
                <b className="strong absolute top-1.25 right-1.25 grid h-6.75 min-w-6.75 place-items-center rounded-[9px] bg-foreground px-1.5 text-white">{count(units)}</b>
                <FullName product={product} className="justify-center text-center text-[17px] leading-[1.2]" />
                <span className="block">{fullMoney(cost)}</span>
              </li>
            ))}
          </ul>
        )}
    </>
  )
}
