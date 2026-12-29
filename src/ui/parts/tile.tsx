'use client'

import { cn } from 'cn'
import { Check, Plus, type LucideIcon } from 'lucide-react'
import { useId, type ReactNode, type Ref } from 'react'
import { leaveAfterClick } from './button'
import { Icon } from './icon'
import { Picture, type PictureTone } from './picture'

interface TileProps {
  readonly children: ReactNode
  /** Il bordo sotto prende colore solo per i soldi: entrano, escono, vendite mancate (AS-28). */
  readonly money?: 'gain' | 'loss' | 'missed'
  readonly className?: string
}

/** Una tessera che si legge: un blocchetto bianco, spesso 3 (STILE-E.md). In un elenco si scrive `<li className="tile …">`. */
export function Tile({ children, money, className }: TileProps) {
  return <div data-money={money} className={cn('tile', className)}>{children}</div>
}

export interface TileButtonProps {
  readonly ref?: Ref<HTMLButtonElement>
  /** Il testo sta in un elemento suo, non sciolto: è lui che si schiarisce quando la tessera è spenta. */
  readonly children: ReactNode
  readonly onClick: () => void
  /** Vale adesso: è gialla e abbassata. */
  readonly chosen?: boolean
  /** Che cosa vuol dire scelta: una cosa fra tante (di solito), o la pagina che si sta guardando. */
  readonly as?: 'choice' | 'page'
  /** Perché non si può premere: è l'unico modo di spegnerla (SC-10). Si legge fermandoci il mouse; scriverlo in vista tocca a chi la mette. */
  readonly why?: string | null
  /** Come si chiama per chi legge ad alta voce, se ciò che c'è scritto non basta. */
  readonly label?: string
  readonly title?: string
  /** La lingua in cui è scritta, se non è quella del gioco. */
  readonly lang?: string
  /** Angoli, altezza, margini. Quanto è spessa: `[--thick:4px]`, se è piccola. */
  readonly className?: string
}

/** Una tessera che si preme: spessa 6, e premuta si abbassa. Tutto ciò che si clicca è fatto così, tranne il pulsante blu. */
export function TileButton({ ref, children, onClick, chosen, as = 'choice', why, label, title, lang, className }: TileButtonProps) {
  const id = useId()
  return (
    <button
      ref={ref}
      type="button"
      lang={lang}
      aria-label={label}
      title={why ?? title}
      aria-disabled={why ? true : undefined}
      aria-describedby={why ? id : undefined}
      aria-pressed={as === 'choice' ? chosen : undefined}
      aria-current={as === 'page' && chosen ? 'page' : undefined}
      className={cn('press', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        if (!why) onClick()
      }}
    >
      {children}
      {why && <span id={id} data-why hidden>{why}</span>}
    </button>
  )
}

interface EmptySpotProps extends Pick<TileButtonProps, 'onClick' | 'chosen' | 'label' | 'className'> {
  /** «Metti un prodotto»: che cosa ci si può mettere. */
  readonly children: string
  readonly icon?: LucideIcon
}

/** Un posto vuoto: il tratteggio, e «+ …». Scelto diventa giallo come gli altri. */
export function EmptySpot({ children, onClick, chosen, label, icon = Plus, className }: EmptySpotProps) {
  return (
    <button
      type="button"
      data-empty
      aria-label={label}
      aria-pressed={chosen}
      className={cn('press flex items-center justify-center gap-2.5 rounded-[15px] px-3 text-lg', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      <Icon of={icon} size={22} bold />
      <span>{children}</span>
    </button>
  )
}

/** Il segno nell'angolo di un'immagine: che cosa succede premendo la tessera. */
export function Corner({ icon, className }: { readonly icon: LucideIcon; readonly className?: string }) {
  return <span aria-hidden className={cn('absolute right-1 bottom-1 z-1 grid size-6.75 place-items-center rounded-lg bg-foreground text-white', className)}><Icon of={icon} size={16} /></span>
}

/** La spunta di ciò che è scelto, dove le scelte possono essere più di una (AS-30). */
export function ChosenMark({ className }: { readonly className?: string }) {
  return <span aria-hidden className={cn('absolute right-0 bottom-0 z-1 grid size-5.5 place-items-center rounded-[7px] bg-foreground text-white', className)}><Icon of={Check} size={15} bold /></span>
}

/** «1», «2»: il numero di un passo, nell'angolo della sua tessera. */
export function StepNumber({ children }: { readonly children: number }) {
  return <span className="absolute top-2 left-2 z-1 grid size-8.5 place-items-center rounded-[11px] bg-foreground text-lg font-semibold text-white">{children}</span>
}

interface ActionTileProps extends Omit<TileButtonProps, 'children' | 'as'> {
  /** Ciò che si vede nel riquadro: una miniatura, una foto, un'icona grande. */
  readonly picture: ReactNode
  readonly tone?: PictureTone
  /** Il segno nell'angolo. Senza, basta l'immagine. */
  readonly icon?: LucideIcon
  /** Che cosa fa: «Cambia prodotto». Due righe al massimo. */
  readonly children: string
}

/** Una cosa da fare, con la sua immagine sopra e il nome sotto: «Cambia prodotto», «Riporta in magazzino», «Sposta»; e le scelte di «Dipingi». */
export function ActionTile({ picture, tone, icon, children, className, ...button }: ActionTileProps) {
  return (
    <TileButton {...button} className={cn('grid grid-rows-[56px_1fr] items-center gap-1.75 p-1.75 pb-2.25 text-center text-base leading-[1.1]', className)}>
      <Picture tone={button.chosen ? 'white' : tone} className="h-full">{picture}{icon && <Corner icon={icon} />}</Picture>
      <span className="text-balance">{children}</span>
    </TileButton>
  )
}
