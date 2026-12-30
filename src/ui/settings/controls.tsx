'use client'

import { cn } from 'cn'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Icon } from '../parts/icon'
import { Tile } from '../parts/tile'

/** «Comandi» (SC-164, SC-165): il mouse e i tasti, da rileggere. Non si cambiano. */
export function ControlsPage() {
  const { groups, does, keys } = useTexts(entry).settings.controls, { mouse, view, shop } = groups.words, { words: say } = does, { shift, space, enter } = keys.words
  return (
    <div className="grid h-full grid-cols-3 gap-4 low:gap-2.75">
      <Group title={mouse}>
        <Line does={say.choose}><Mouse gesture="left" /></Line>
        <Line does={say.move}><Mouse gesture="leftDrag" /></Line>
        <Line does={say.sendOwner}><Mouse gesture="right" /></Line>
        <Line does={say.turn}><Mouse gesture="rightDrag" /></Line>
        <Line does={say.zoom}><Mouse gesture="wheel" /></Line>
        <Line does={say.another}><Key>{shift}</Key><Mouse gesture="left" /></Line>
      </Group>
      <Group title={view}>
        <Line does={say.move}>{['W', 'A', 'S', 'D'].map((key) => <Key key={key}>{key}</Key>)}</Line>
        <Line does={say.move}>{[ArrowUp, ArrowLeft, ArrowDown, ArrowRight].map((arrow, i) => <Key key={i}><Icon of={arrow} size={19} bold /></Key>)}</Line>
        <Line does={say.turn}><Key>Q</Key><Key>E</Key></Line>
        <Line does={say.zoom}><Key>+</Key><Key>−</Key></Line>
        <Line does={say.all}><Key>0</Key></Line>
        <Line does={say.owner}><Key>P</Key></Line>
        <Line does={say.walls}><Key>M</Key></Line>
        <Line does={say.outside}><Key>V</Key></Line>
        <Line does={say.grid}><Key>G</Key></Line>
      </Group>
      <Group title={shop}>
        <Line does={say.pause}><Key wide>{space}</Key></Line>
        <Line does={say.main}><Key>{enter}</Key></Line>
        <Line does={say.close}><Key>Esc</Key></Line>
        <Line does={say.opening}><Key>O</Key></Line>
        <Line does={say.rotate}><Key>R</Key></Line>
        <Line does={say.sections}><Key>1</Key><Key>2</Key><Key>5</Key></Line>
        <Line does={say.notices}><Key>N</Key></Line>
        <Line does={say.manual}><Key>H</Key></Line>
      </Group>
    </div>
  )
}

function Group({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <Tile className="flex flex-col px-5 pt-3.75 pb-3 low:px-3.25 low:py-2.25">
      <h2 className="strong mb-1.75 text-[21px] leading-[1.3] low:mb-0.5 low:text-lg low:leading-[1.3]">{title}</h2>
      <dl className="flex min-h-0 flex-1 flex-col">{children}</dl>
    </Tile>
  )
}

/** Un gesto o un tasto, e che cosa fa. */
function Line({ does, children }: { readonly does: string; readonly children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center gap-3.5 border-t-2 border-[#e6eef4] text-lg leading-[1.15] first:border-0 low:gap-2.25 low:text-base low:leading-[1.15]">
      <dt className="flex w-44 shrink-0 items-center gap-1.75 low:w-36.5 low:gap-1.25">{children}</dt>
      <dd>{does}</dd>
    </div>
  )
}

function Key({ wide = false, children }: { readonly wide?: boolean; readonly children: ReactNode }) {
  return (
    <kbd className={cn('mb-1.25 grid h-9.5 min-w-10 place-items-center rounded-[11px] bg-[linear-gradient(180deg,#fff,#eef4f8)] px-2.75 font-sans text-[17px] font-semibold shadow-[0_5px_0_#a9bfce,inset_0_0_0_1.5px_#d3e0ea] low:h-8 low:min-w-8 low:px-2 low:text-base low:shadow-[0_4px_0_#a9bfce,inset_0_0_0_1.5px_#d3e0ea]', wide && 'min-w-26 low:min-w-20')}>
      {children}
    </kbd>
  )
}

/** Il topo, con in blu ciò che si preme; le frecce ai lati quando si trascina. */
function Mouse({ gesture }: { readonly gesture: 'left' | 'leftDrag' | 'right' | 'rightDrag' | 'wheel' }) {
  const { words } = useTexts(entry).settings.controls.gestures, line = { stroke: '#8fa9bb', strokeWidth: 2 }, blue = 'var(--color-primary)'
  const drag = gesture.endsWith('Drag'), left = gesture.startsWith('left'), right = gesture.startsWith('right')
  return (
    <svg role="img" aria-label={words[gesture]} viewBox={drag ? '-14 0 62 46' : '0 0 34 46'} className="h-20.5 max-h-full low:h-11">
      <rect x="2" y="2" width="30" height="42" rx="15" fill="#fff" stroke="#8fa9bb" strokeWidth="2.5" />
      {left && <path d="M16 3.3a13 13 0 0 0-12.7 13V19H16z" fill={blue} />}
      {right && <path d="M18 3.3a13 13 0 0 1 12.7 13V19H18z" fill={blue} />}
      <path d="M3 19.5h28M17 3v16" {...line} />
      <rect x="14" y="8" width="6" height="11" rx="3" fill={gesture === 'wheel' ? blue : '#fff'} {...line} />
      {drag && <path d="M-6 24l-6 6 6 6M40 24l6 6-6 6" fill="none" stroke={blue} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}
