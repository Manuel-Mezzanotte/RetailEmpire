'use client'

import { cn } from 'cn'
import { Volume2, VolumeX } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { TileButton } from '../parts/tile'

interface FaderProps {
  readonly name: string
  /** Che cosa regola: una miniatura, una foto, un'icona. */
  readonly picture: ReactNode
  readonly value: number
  /** «Generale» regola tutti gli altri: è più largo, e ha il bordo scuro. */
  readonly main?: boolean
  readonly onTurn: (to: number) => void
  /** Lo si è lasciato: si sente un suono di prova (SC-155). */
  readonly onLeave: () => void
  /** Il nome del tasto che lo spegne, e che poi rimette il numero di prima. */
  readonly muteLabel: string
  readonly onMute: () => void
}

/** Un cursore del mixer. Sotto c'è una barra vera del browser, trasparente: si trascina, si clicca e si muove con le frecce come tutte le altre. */
export function Fader({ name, picture, value, main = false, onTurn, onLeave, muteLabel, onMute }: FaderProps) {
  const turned = useRef(false), isOff = value === 0
  return (
    <li className={cn('tile grid min-h-0 min-w-0 grid-rows-[96px_42px_minmax(0,1fr)_auto_44px] justify-items-center gap-2.5 p-2.25 pb-3.5 text-center text-[17px] leading-[1.12] font-semibold low:grid-rows-[58px_38px_minmax(0,1fr)_auto_40px] low:gap-1.5 low:px-1.5 low:pt-1.75 low:pb-2.75 low:text-base low:tracking-[-0.02em]', main && 'p-3.25 pb-4 shadow-[0_3px_0_var(--color-edge),inset_0_0_0_4px_var(--color-foreground)] low:p-2.25 low:pb-3')}>
      <Picture className={cn('h-full w-full', isOff && 'opacity-45')}>{picture}</Picture>
      <span aria-hidden className={cn('self-center text-balance', main && 'text-[21px] low:text-lg')}>{name}</span>
      <div className={cn('group relative h-full rounded-[11px] bg-[#d5e1ea] shadow-[inset_0_3px_0_#bccbd7]', main ? 'w-7 [--knob:38px]' : 'w-5 [--knob:32px]')}>
        <i aria-hidden className="absolute inset-x-0 bottom-0 rounded-[11px] bg-[linear-gradient(90deg,#3a5078,#1d2f4d)]" style={{ height: isOff ? 0 : `calc(${value / 100} * (100% - var(--knob)) + var(--knob) / 2)` }} />
        <span
          aria-hidden
          className={cn('absolute left-1/2 grid h-(--knob) -translate-x-1/2 place-items-center rounded-[11px] bg-white shadow-[0_6px_0_#9fb6c6,0_9px_12px_rgb(20_40_70/25%),inset_0_0_0_1.5px_#dfe9f0] after:h-1 after:w-1/2 after:rounded-xs after:bg-[#9db3c3] group-has-focus-visible:outline-[3.5px] group-has-focus-visible:outline-offset-2 group-has-focus-visible:outline-chosen-low', main ? 'w-21' : 'w-15.5')}
          style={{ bottom: `calc(${value / 100} * (100% - var(--knob)))` }}
        />
        <input
          type="range" min={0} max={100} value={value} aria-label={name} aria-orientation="vertical"
          className={cn('absolute inset-y-0 left-1/2 h-full -translate-x-1/2 cursor-pointer appearance-none bg-transparent opacity-0 [direction:rtl] [writing-mode:vertical-lr] [&::-moz-range-thumb]:h-(--knob) [&::-webkit-slider-thumb]:h-(--knob) [&::-webkit-slider-thumb]:appearance-none', main ? 'w-21 [&::-moz-range-thumb]:w-21 [&::-webkit-slider-thumb]:w-21' : 'w-15.5 [&::-moz-range-thumb]:w-15.5 [&::-webkit-slider-thumb]:w-15.5')}
          onChange={(event) => {
            turned.current = true
            onTurn(event.target.valueAsNumber)
          }}
          onPointerUp={(event) => {
            turned.current = false
            onLeave()
            // se no Spazio e le frecce resterebbero sue
            event.currentTarget.blur()
          }}
          // un tasto che non l'ha mosso, come Tab che ci arriva, non fa sentire niente
          onKeyUp={() => {
            if (turned.current) onLeave()
            turned.current = false
          }}
        />
      </div>
      <b aria-hidden className={cn('strong tabular-nums', main ? 'text-4xl leading-none low:text-[30px] low:leading-none' : 'text-[26px] leading-none', isOff && 'text-[#8fa2b2]')}>{value}</b>
      <TileButton label={muteLabel} title={muteLabel} onClick={onMute} className="grid h-10.5 w-full place-items-center rounded-[13px] [--thick:5px] low:h-9.5"><Icon of={isOff ? VolumeX : Volume2} size={22} /></TileButton>
    </li>
  )
}
