'use client'

import { ArrowLeftRight, Move, Undo2, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { useEffect, useRef, type ReactNode } from 'react'
import { fits, getFurniture, getGoods } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { Command } from '@/shared/commands'
import type { Reason } from '@/shared/reasons'
import { sayReason } from '@/text'
import { Cutout } from '../game/miniature'
import { useShop } from '../game/shop'
import { useLanguage } from '../language'
import { Icon } from '../parts/icon'
import { Photo } from '../parts/picture'
import { ActionTile, TileButton } from '../parts/tile'

/** Una cosa che si può fare, oltre a quella del pulsante blu. */
export interface Action {
  /** Che cosa fa: «Cambia prodotto». */
  readonly name: string
  /** Dove di posto ce n'è poco: «Cambia». Chi legge ad alta voce sente sempre il nome intero. */
  readonly short?: string
  readonly icon: LucideIcon
  readonly picture: ReactNode
  /** L'immagine dice già tutto: nell'angolo non serve il segno. */
  readonly plain?: true
  /** Perché non si può. Con `impossible` la tessera non c'è (SC-54). */
  readonly can: Reason | null
  /** Lo si sta già facendo: la tessera resta al suo posto, spenta, e fermandoci il mouse si legge questo. */
  readonly doing?: string
  /** Un comando alle regole, oppure qualcosa che si apre. */
  readonly does: Command | (() => void)
  /** Ci si torna con la tastiera: riparte da qui. */
  readonly takesFocus?: boolean
}

interface ActionsProps {
  readonly all: readonly Action[]
  /** In fila, senza immagini: dove sopra ci sono già tanti ripiani, o una cassa. */
  readonly small?: boolean
  /** Fra poco ne può comparire un'altra da sola: anche una sola è alta come due, e la scheda non si muove. */
  readonly growing?: boolean
}
/** Le altre cose che si possono fare (SC-54, SC-59): tessere affiancate, larghe uguali. */
export function Actions({ all, small = false, growing = false }: ActionsProps) {
  const shown = all.filter(({ can, doing }) => doing || can?.code !== 'impossible')
  if (!shown.length) return null
  return (
    <div className={cn('grid gap-2.25', ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3'][shown.length])}>
      {shown.map((action) => <One key={action.name} action={action} small={small || (shown.length === 1 && !growing)} />)}
    </div>
  )
}

/** Il comando di una tessera. Un doppio clic è uno solo: finché le regole non hanno risposto al primo, il secondo non vale. */
export function useCommand() {
  const { controls } = useShop(), place = useRef<HTMLButtonElement>(null), isWaiting = useRef(false)
  const give = (command: Command): void => {
    if (!place.current || isWaiting.current) return
    isWaiting.current = true
    controls.give(command, place.current.getBoundingClientRect(), () => { isWaiting.current = false })
  }
  return { place, give }
}

/** Una tessera. Un lavoro che aspetta già si legge al posto del nome (SC-58); gli altri motivi fermandoci il mouse. */
function One({ action: { name, short, icon, picture, plain, can, doing, does, takesFocus }, small }: { readonly action: Action; readonly small: boolean }) {
  const { place, give } = useCommand(), language = useLanguage()
  useEffect(() => { if (takesFocus) place.current?.focus({ preventScroll: true }) }, [takesFocus, place])
  const press = (): void => (typeof does === 'function' ? does() : give(does))
  const why = doing ?? (can && can.code !== 'impossible' ? sayReason(can, language) : null), listed = !doing && can?.code === 'work.listed' ? why : null
  const button = { ref: place, why, onClick: press, label: listed ? `${name}: ${listed}` : small && short ? name : undefined }
  if (!small) return <ActionTile {...button} icon={plain ? undefined : icon} picture={picture} className="low:grid-rows-[42px_1fr] low:gap-1.25 low:pb-2">{listed ?? name}</ActionTile>
  return (
    <TileButton {...button} className="flex h-10.5 items-center justify-center gap-2 rounded-[14px] px-2 low:h-9.5">
      <Icon of={icon} size={18} /><span>{listed ?? short ?? name}</span>
    </TileButton>
  )
}

/** I prodotti che fanno da esempio in «Cambia prodotto», dal primo che si pensa. */
const EXAMPLES: readonly CatalogId[] = ['rice', 'flour', 'penne', 'fresh-milk', 'yogurt', 'butter']
/** Due prodotti che lì ci stanno, diversi da quello di adesso. */
function TwoOthers({ model, not }: { readonly model: CatalogId; readonly not: CatalogId | null }) {
  const [one, other] = EXAMPLES.filter((product) => product !== not && fits(getFurniture(model), getGoods(product)))
  return <>{one && <Cutout model={one} className="absolute bottom-1.5 left-4 h-11" />}{other && <Cutout model={other} className="absolute bottom-1.5 left-11.5 h-11" />}</>
}

type Given = Pick<Action, 'name' | 'short' | 'can' | 'does' | 'takesFocus'>
export const changeProduct = (model: CatalogId, now: CatalogId | null, given: Given): Action => ({ ...given, icon: ArrowLeftRight, picture: <TwoOthers model={model} not={now} /> })
export const takeBack = (given: Given): Action => ({ ...given, icon: Undo2, picture: <Photo of="stockroom" /> })
export const move = (model: CatalogId, given: Given): Action => ({ ...given, icon: Move, picture: <Cutout model={model} /> })
