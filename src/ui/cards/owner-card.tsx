'use client'

import { Hand, Undo2 } from 'lucide-react'
import type { OwnerPage } from '@/shared/pages/owner'
import type { Saying } from '@/shared/pages/saying'
import { nameOf } from '@/catalog'
import { cards, furnitureName } from '@/text'
import { CommandButton } from '../game/command-button'
import { Cutout } from '../game/miniature'
import { ProductName, ThingName } from '../game/names'
import { useLanguage, useTexts } from '../language'
import { Picture } from '../parts/picture'
import { Owner } from '../parts/portrait'
import { Tile } from '../parts/tile'
import { Actions } from './actions'
import { Frame, useCardPage } from './frame'
import { NextJobs } from './next-jobs'

/** La scheda di chi gioca (SC-59): che cosa sta facendo, che cosa ha in mano, come si ferma, e che cosa farà dopo (SC-231). */
export function OwnerCard() {
  const page = useCardPage<OwnerPage>({ page: 'owner' }), { buttons, words } = useTexts(cards).owner
  if (!page) return null
  const { can } = page, isIdle = can.stop?.code === 'impossible', putBack = { do: 'owner.work', work: { kind: 'putBack' } } as const
  return (
    <Frame of="owner" name={words.name}>
      <Now page={page} />
      {/* «Fermati» sta a sinistra e «Rimetti a posto» a destra: uno compare quando l'altro se ne va, e mai sotto lo stesso clic */}
      {!(isIdle && can.putBack?.code === 'impossible') && (
        <div className="mb-0.5 grid grid-cols-2 gap-2.25">
          <div><Actions small all={[{ name: buttons.stop, icon: Hand, picture: null, can: can.stop, does: { do: 'owner.stop' } }]} /></div>
          {/* da fermo, con della merce in mano, è la mossa che ci si aspetta: allora è blu, e lo preme anche Invio (SC-165) */}
          {isIdle
            ? <CommandButton main wide icon={Undo2} command={putBack} can={can.putBack} className="h-10.5 min-h-0 rounded-[14px] px-2 text-base low:h-9.5">{buttons.putBack}</CommandButton>
            : <div><Actions small all={[{ name: buttons.putBack, icon: Undo2, picture: null, can: can.putBack, does: putBack }]} /></div>}
        </div>
      )}
      <NextJobs />
    </Frame>
  )
}

type Says = Extract<Saying, { readonly code: `owner.${string}` }>
/** Un nome più lungo di così, scritto grande, prenderebbe tre righe. */
const LONG = 12

/** Che cosa fa e che cosa ha in mano. È alta sempre uguale: chi va e viene con i colli non fa saltare ciò che c'è sotto. */
export function Now({ page: { says: now, holds } }: { readonly page: OwnerPage }) {
  const { owner: { words }, goods } = useTexts(cards), language = useLanguage(), says = now as Says, [held, another] = holds
  const isServing = says.code === 'owner.serve' || says.code === 'owner.finishing', name = 'product' in says ? nameOf(says.product)[language] : 'furniture' in says ? furnitureName(says.furniture, language) : null
  const big = `strong -my-1 min-h-0 py-1 tracking-[-0.02em] ${name && name.length > LONG ? 'text-2xl leading-[1.05]' : 'text-[32px] leading-[1.1]'}`
  return (
    <Tile className="grid grid-cols-[132px_minmax(0,1fr)] items-center gap-4 p-2 pr-3.5 text-lg leading-[1.2]">
      <Picture tone="floor" className="h-37.5 low:h-28"><Owner pose={held ? 'carry' : isServing ? 'scan' : 'idle'} className={`inset-x-0 top-2.5 ${held || isServing ? 'h-46.5' : 'h-50'}`} /></Picture>
      <div className="min-w-0">
        {says.code === 'owner.idle' || says.code === 'owner.going' ? <b className="strong block text-[26px] leading-[1.15] tracking-[-0.02em]">{says.code === 'owner.idle' ? words.idle : words.going}</b> : (
          <>
            <span className="block text-muted-foreground">{words.doing[says.code.slice('owner.'.length) as keyof typeof words.doing]}</span>
            {'product' in says ? <ProductName product={says.product} className={big} /> : 'furniture' in says && <ThingName of={says.furniture} className={big} />}
          </>
        )}
        {held && another
          ? (
            // due colli: una tessera per uno, dal primo che poserà (ME-58)
            <ul className="mt-2.5 grid grid-cols-2 gap-2 text-center text-base leading-[1.1] low:mt-1.5 low:text-sm low:leading-none">
              {[held, another].map(({ product, units }, i) => (
                <li key={i} className="min-w-0">
                  <Picture className="h-10.5 w-full low:h-6"><Cutout model={product} /></Picture>
                  <span className="sr-only">{nameOf(product)[language]} </span><b className="strong mt-1 block whitespace-nowrap low:mt-0.5">{goods.words.units({ units })}</b><span className="sr-only"> {words.holding}</span>
                </li>
              ))}
            </ul>
          ) : held ? (
            <div className="mt-3 flex items-center gap-2.75 text-base leading-[1.2] low:mt-1.5">
              <Picture className="h-14 w-15.5 shrink-0 low:h-10 low:w-12"><Cutout model={held.product} /></Picture>
              <span><span className="sr-only">{nameOf(held.product)[language]} </span><b className="strong block text-[19px]">{goods.words.units({ units: held.units })}</b>{words.holding}</span>
            </div>
          ) : <span className="mt-2.5 block text-muted-foreground low:mt-1.5">{words.empty}</span>}
      </div>
    </Tile>
  )
}
