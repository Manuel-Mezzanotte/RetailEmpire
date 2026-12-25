import symbols from '@/shared/symbols/shop.json'

const PATHS = Object.values(symbols)

/** Il simbolo scelto per il negozio (AS-48). Prende il colore di ciò che ha intorno: i colori aziendali non toccano l'interfaccia (AS-28). */
export function ShopSymbol({ symbol, size = 28 }: { readonly symbol: number; readonly size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden className="shrink-0"><path d={PATHS[symbol]} /></svg>
}
