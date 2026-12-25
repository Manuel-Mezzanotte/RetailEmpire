import type { CSSProperties } from 'react'
import symbols from '@/shared/symbols/shop.json'
import { TINTS } from '@/shared/tints'

const [green, orange, blue, raspberry, violet, dark] = TINTS.slice(24).map(({ color }) => color)
/** Il colore di ogni simbolo dell'insegna, fra i sei aziendali (PA-20, PA-21). */
const COLORS: Readonly<Record<keyof typeof symbols, string>> = {
  basket: green, cart: dark, apple: raspberry, carrot: orange, bread: orange, bottle: blue, leaf: green, sun: orange, star: violet, house: blue, crown: violet, check: green,
}
/** Riga per riga, dalla più lontana. */
const ROWS: readonly (readonly (keyof typeof symbols)[])[] = [
  ['leaf', 'bread', 'house', 'cart', 'sun', 'apple', 'check'],
  ['star', 'bottle', 'carrot', 'leaf', 'crown', 'basket', 'house'],
  ['apple', 'cart', 'sun', 'star', 'bread', 'bottle', 'leaf'],
  ['crown', 'basket', 'apple', 'house', 'check', 'carrot', 'star'],
  ['bottle', 'leaf', 'crown', 'carrot', 'cart', 'apple', 'sun'],
  ['bread', 'star', 'check', 'bottle', 'sun', 'leaf', 'basket'],
  ['house', 'carrot', 'cart', 'apple', 'basket', 'crown', 'bread'],
]

/** Il fondo di tutto ciò che viene prima del negozio, con e senza tessere. */
export const BACKGROUND = 'linear-gradient(115deg, #f0f5f1 0%, #ecf4ee 42%, #fff3dc 100%)'

/**
 * Lo sfondo: i dodici simboli dell'insegna come tessere di un gioco da tavolo, che svaniscono verso le scritte. Le misure sono in `em`, e la
 * grandezza del carattere segue la finestra: così le tessere la riempiono sempre. È una vista senza punto di fuga, come quella dei giochi da
 * tavolo: per il browser è una trasformazione piana, e i bordi restano nitidi.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden" style={{ background: BACKGROUND }}>
      <div className="absolute inset-0" style={{ maskImage: 'linear-gradient(90deg, transparent max(37%, 488px), #000 70%)' }}>
        <div className="absolute top-1/2 left-2/3 grid grid-cols-7 gap-[1.92em]" style={{ fontSize: 'max(.98vw, 1.74vh)', width: '100em', margin: '-50em 0 0 -47em', transform: 'scaleY(.64) rotate(-34deg)' }}>
          {ROWS.flat().map((name, i) => <Tile key={i} name={name} />)}
        </div>
      </div>
    </div>
  )
}

/** Il bordo di una tessera, uno strato dopo l'altro: sullo schermo va dritto in giù. */
const EDGE = Array.from({ length: 14 }, (_, i) => `${-0.045 * (i + 1)}em ${0.066 * (i + 1)}em 0 ${i > 11 ? '#c3d1c8' : '#d5e0d8'}`).join(', ')
const TILE: CSSProperties = { background: 'linear-gradient(135deg, #ffffff, #f1f6f1)', boxShadow: `${EDGE}, -1.8em 2.7em 2.7em rgb(16 53 54 / 16%)` }

function Tile({ name }: { readonly name: keyof typeof symbols }) {
  const path = symbols[name], color = COLORS[name]
  return (
    <div className="grid aspect-square place-items-center rounded-[2.7em]" style={TILE}>
      <svg viewBox="0 0 24 24" className="size-[58%] overflow-visible">
        <path d={path} transform="translate(-.45 .65)" fill={color} style={{ filter: 'brightness(.72)' }} />
        <path d={path} fill={color} />
      </svg>
    </div>
  )
}
