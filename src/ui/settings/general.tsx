'use client'

import { cn } from 'cn'
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { entry, LANGUAGES } from '@/text'
import { setLanguage, useLanguage, useTexts } from '../language'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { TileButton } from '../parts/tile'
import { QUALITIES, setQuality, useQuality } from './quality'

/** «Gioco» (SC-154): la lingua e la qualità grafica. Valgono subito, e restano in questo browser. */
export function GeneralPage() {
  const language = useLanguage(), quality = useQuality(), { words, qualities } = useTexts(entry).settings
  return (
    <div className="grid h-full grid-rows-[auto_240px_auto_minmax(0,1fr)] gap-3.5 low:grid-rows-[auto_140px_auto_minmax(0,1fr)] low:gap-2.25">
      <Title>{words.language}</Title>
      <div role="group" aria-label={words.language} className="grid min-h-0 grid-cols-2 gap-4.5 pb-2">
        {LANGUAGES.map(({ language: one, name }) => (
          <Scene key={one} name={name} lang={one} chosen={one === language} onClick={() => setLanguage(one)}>
            <Picture className="h-full rounded-[14px] bg-[linear-gradient(180deg,#22305a,#42518a)]"><HangingSign>{entry[one].settings.words.open}</HangingSign></Picture>
          </Scene>
        ))}
      </div>
      <Title>{words.quality}</Title>
      <div role="group" aria-label={words.quality} className="grid min-h-0 grid-cols-3 gap-4.5 pb-2">
        {QUALITIES.map((one) => (
          <Scene key={one} name={qualities.words[one]} chosen={one === quality} onClick={() => setQuality(one)}>
            {/* lo stesso posto del negozio, com'è con quella qualità */}
            <Picture className="h-full rounded-[14px]"><span className="absolute inset-x-0 top-0 h-[120%] bg-cover" style={{ backgroundImage: `url(/photos/quality-${one}.webp)` }} /></Picture>
          </Scene>
        ))}
      </div>
    </div>
  )
}

const Title = ({ children }: { readonly children: string }) => <h2 className="strong pl-1 text-[23px] leading-[1.1]">{children}</h2>

interface SceneProps {
  readonly name: string
  readonly lang?: string
  readonly chosen: boolean
  readonly onClick: () => void
  readonly children: ReactNode
}
/** Una scelta con la sua scena sopra: quella che vale è gialla, con la spunta. */
function Scene({ name, lang, chosen, onClick, children }: SceneProps) {
  return (
    <TileButton lang={lang} label={name} chosen={chosen} onClick={onClick} className="grid grid-rows-[minmax(0,1fr)_auto] gap-3 rounded-[22px] p-2.5 pb-3.75 text-center text-[23px] leading-[1.3] low:gap-1.75 low:p-1.75 low:pb-2.5 low:text-lg low:leading-[1.3]">
      {children}
      <span>{name}</span>
      {chosen && <span aria-hidden className="absolute top-4.5 right-4.5 z-1 grid size-8.5 place-items-center rounded-full bg-[#1d2f4d] text-white"><Icon of={Check} size={21} bold /></span>}
    </TileButton>
  )
}

/** Il cartello appeso alla porta del negozio, un poco storto, nella lingua che si sceglie. */
function HangingSign({ children }: { readonly children: string }) {
  return (
    <span aria-hidden className="relative mt-8.5 grid h-19.5 w-52.5 -rotate-3 place-items-center rounded-2xl bg-[linear-gradient(180deg,#fff,#e9f1f7)] text-[38px] text-[#1d2f4d] shadow-[0_4px_0_#9fb3c6] low:mt-6.5 low:h-12 low:w-32.5 low:text-2xl">
      <span className={cn(CORD, 'left-9 -skew-x-22')} />
      <span className={cn(CORD, 'right-9 skew-x-22')} />
      <b className="strong">{children}</b>
    </span>
  )
}
const CORD = 'absolute bottom-full h-8.5 w-0.75 bg-[#c3cde4]'
