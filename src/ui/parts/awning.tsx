import { cn } from 'cn'

/** Trentuno spicchi, dispari: comincia e finisce con il magenta. Larghi 44 su 1440, e si allargano con la pagina. */
const STRIPES = 31, WIDE = 44, WHOLE = STRIPES * WIDE
const INDEXES = Array.from({ length: STRIPES }, (_, at) => at)
/** Il bordo di sopra di uno spicchio: il primo e l'ultimo hanno l'angolo tondo. */
const top = (at: number): string => (at === 0 ? 'M0,10 q0,-10 10,-10 H44' : at === STRIPES - 1 ? `M${at * WIDE},0 h34 q10,0 10,10` : `M${at * WIDE},0 h44`)
const SCALLOP = 'a22,15 0 0 1 -44,0'
const SHADE = `M0,18 V10 q0,-10 10,-10 H${WHOLE - 10} q10,0 10,10 V18 ${INDEXES.map(() => SCALLOP).join(' ')} Z`

/** La tenda del negozio, in cima alle pagine grandi e solo lì (AS-27). Sporge di 10 dai lati del suo vassoio. */
export function Awning({ className }: { readonly className?: string }) {
  return (
    <span aria-hidden className={cn('pointer-events-none absolute -top-3.5 -right-2.5 -left-2.5 z-1 h-8.5 drop-shadow-[0_4px_3px_rgb(30_40_70/22%)] low:-top-3 low:h-7', className)}>
      <svg viewBox={`0 0 ${WHOLE} 34`} preserveAspectRatio="none" className="block size-full">
        <defs>
          <linearGradient id="awning-light" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#1d1030" stopOpacity=".16" />
          </linearGradient>
        </defs>
        {INDEXES.map((at) => <path key={at} d={`${top(at)} V18 ${SCALLOP} Z`} className={at % 2 ? 'fill-white' : 'fill-awning'} />)}
        <path d={SHADE} fill="url(#awning-light)" />
      </svg>
    </span>
  )
}
