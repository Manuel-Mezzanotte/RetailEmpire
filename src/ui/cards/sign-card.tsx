'use client'

import { useState } from 'react'
import type { SignPage } from '@/shared/pages/sign'
import type { CompanyTint } from '@/shared/tints'
import { cards, entry, parts } from '@/text'
import { CompanyColors } from '../entry/company-colors'
import { useShop } from '../game/shop'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { ShopSymbol } from '../parts/shop-symbol'
import { Frame, useCardPage } from './frame'

interface Pair { readonly main: CompanyTint; readonly second: CompanyTint }

/** La scheda dell'insegna (SC-64): il nome e il simbolo si leggono e basta (PA-26), i due colori si cambiano gratis, e il negozio li mostra subito. */
export function SignCard() {
  const page = useCardPage<SignPage>({ page: 'sign' })
  return page && <Company page={page} />
}

export function Company({ page }: { readonly page: SignPage }) {
  const { controls } = useShop(), { words } = useTexts(entry).newGame, { name } = useTexts(cards).sign.words, { cancel } = useTexts(parts).buttons
  // le regole li vogliono fra i sei (PA-21), e la pagina dice i loro
  const now: Pair = { main: page.main as CompanyTint, second: page.second as CompanyTint }, [found] = useState(now)
  // ciò che si è appena scelto, finché le regole non hanno risposto: due clic di fila cambiano tutti e due i colori
  const [wanted, setWanted] = useState<Pair | null>(null), shown = wanted ?? now
  const paint = (next: Pair, from: HTMLElement | null): void => {
    setWanted(next)
    controls.give({ do: 'shop.colors', ...next }, from?.getBoundingClientRect() ?? { x: 0, y: 0 }, () => setWanted((last) => (last === next ? null : last)))
  }
  const row = (which: keyof Pair, other: keyof Pair) => (
    <div className="flex flex-col gap-1.5 [--grow:1px]">
      <p className="flex justify-between gap-3"><span aria-hidden className="font-semibold">{words[which]}</span><span className="text-muted-foreground">{words.colors[shown[which]]}</span></p>
      <CompanyColors label={words[which]} chosen={shown[which]} taken={shown[other]} onPick={(tint) => paint({ ...shown, [which]: tint }, document.activeElement as HTMLElement | null)} />
    </div>
  )
  // con la ✕ i colori nuovi restano, con «Annulla» tornano quelli che c'erano aprendo la scheda (SC-64)
  const undo = (
    <Button
      tone="quiet"
      onClick={() => {
        if (shown.main !== found.main || shown.second !== found.second) paint(found, null)
        controls.close()
      }}
    >
      {cancel}
    </Button>
  )
  return (
    <Frame of="sign" name={name} bottom={<div className="flex justify-end">{undo}</div>}>
      <div className="flex flex-col gap-4">
        <p className="flex items-center gap-3 text-lg font-semibold"><ShopSymbol symbol={page.symbol} /><span className="min-w-0 wrap-anywhere">{page.name}</span></p>
        {row('main', 'second')}
        {row('second', 'main')}
      </div>
    </Frame>
  )
}
