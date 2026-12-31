'use client'

import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { Command } from '@/shared/commands'
import type { Reason } from '@/shared/reasons'
import { CommandButton } from '../game/command-button'
import { useKeys } from '../keys'
import { Button } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { Photo, Picture } from '../parts/picture'
import { Tile } from '../parts/tile'
import { isWritten, Why } from './why'

interface OwnerButtonProps {
  /** L'azione, con un verbo: «Rifornisci». */
  readonly children: string
  readonly command: Command | null
  /** Perché non si può. Con `impossible` il pulsante non c'è (SC-54). */
  readonly can: Reason | null
}
/**
 * Il pulsante blu di una scheda: manda il proprietario, e per questo ha la sua foto. Spento, il motivo sta dentro la sua altezza, sotto il
 * nome: così si spegne e si riaccende da solo, mentre il lavoro va avanti, senza che ciò che gli sta sotto si muova (SC-10, SC-60).
 */
export function OwnerButton({ children, command, can }: OwnerButtonProps) {
  const id = useId(), isOff = isWritten(can)
  if (can?.code === 'impossible') return null
  return (
    <div className="mb-1 grid *:[grid-area:1/1]">
      <CommandButton
        main wide size="large" photo={<Photo of="owner" />} command={command} can={can} whyIn={id}
        className={cn('h-full low:min-h-13 low:py-1 low:[&>[data-picture]]:h-10', isOff && 'items-start pt-2 leading-none low:pt-1.75 [&>[data-picture]]:self-center')}
      >
        {children}
      </CommandButton>
      {/* sta sopra il pulsante, non dentro: il nome di un prodotto qui si clicca (SC-13) */}
      {isOff && <div id={id} className="pointer-events-none relative pt-7.75 pr-3 pb-2 pl-22.25 low:pt-7.25 low:pb-1 text-base leading-[1.1] *:pointer-events-auto"><Why>{can}</Why></div>}
    </div>
  )
}

/** Quando la mossa che ci si aspetta non è un lavoro: apre un elenco, o porta altrove. Lo preme anche Invio (SC-165). */
export function NextStep({ children, icon, onClick, takesFocus }: { readonly children: string; readonly icon: LucideIcon; readonly onClick: () => void; readonly takesFocus: boolean }) {
  const place = useRef<HTMLDivElement>(null)
  useEffect(() => { if (takesFocus) place.current?.querySelector('button')?.focus({ preventScroll: true }) }, [takesFocus])
  useKeys('panel', (event) => enterPresses(event, { text: children, onClick }))
  return <div ref={place} className="mb-1 grid"><Button tone="main" size="large" wide icon={icon} onClick={onClick} className="low:min-h-13">{children}</Button></div>
}

/** Ci stai già pensando tu: la riga che lo dice prende il posto del pulsante blu, ed è alta come lui (SC-57). */
export function OnIt({ children }: { readonly children: string }) {
  return (
    <Tile className="mb-1 flex min-h-15 items-center gap-4.5 py-1.5 low:min-h-13 low:py-1 pr-4 pl-1.75 text-lg leading-tight font-semibold">
      <Picture tone="you" className="h-11.5 w-16 shrink-0 low:h-10"><Photo of="owner" /></Picture>
      <span>{children}</span>
    </Tile>
  )
}
