// I trenta colori con cui si dipinge, nell'ordine di Tint (docs/tecnica/formati.md, 1): AS-26, poi AS-17.

/** Il colore, e la scritta che ci si legge sopra (AS-21): bianca, oppure scura, `DARK_INK`. */
export const TINTS: readonly { readonly color: string; readonly ink: 'white' | 'dark' }[] = [
  // neutre
  { color: '#f4f5f2', ink: 'dark' }, // 0 bianco
  { color: '#fff5e0', ink: 'dark' }, // 1 crema
  { color: '#e4c9a0', ink: 'dark' }, // 2 sabbia
  { color: '#cbd3d3', ink: 'dark' }, // 3 grigio chiaro
  { color: '#99a5a7', ink: 'dark' }, // 4 grigio
  { color: '#2b3638', ink: 'white' }, // 5 antracite
  { color: '#e4b473', ink: 'dark' }, // 6 legno chiaro
  { color: '#80562d', ink: 'white' }, // 7 legno scuro
  // chiare
  { color: '#f1cdc8', ink: 'dark' }, // 8 rosa cipria
  { color: '#f8cfa6', ink: 'dark' }, // 9 pesca
  { color: '#f7e4a0', ink: 'dark' }, // 10 giallo chiaro
  { color: '#d3dfbf', ink: 'dark' }, // 11 verde salvia
  { color: '#bfe3da', ink: 'dark' }, // 12 verde acqua
  { color: '#c9dae6', ink: 'dark' }, // 13 celeste
  { color: '#d9cfe8', ink: 'dark' }, // 14 lilla
  { color: '#cbbfae', ink: 'dark' }, // 15 tortora
  // forti
  { color: '#aa4a36', ink: 'white' }, // 16 mattone
  { color: '#ff9433', ink: 'dark' }, // 17 arancio
  { color: '#f0bf3c', ink: 'dark' }, // 18 giallo
  { color: '#4a7f3d', ink: 'white' }, // 19 verde prato
  { color: '#008577', ink: 'white' }, // 20 verde petrolio
  { color: '#225787', ink: 'white' }, // 21 blu
  { color: '#a73d63', ink: 'white' }, // 22 lampone
  { color: '#6b599b', ink: 'white' }, // 23 viola
  // i sei colori aziendali (PA-21)
  { color: '#008577', ink: 'white' }, // 24 verde
  { color: '#ff9433', ink: 'dark' }, // 25 arancio
  { color: '#225787', ink: 'white' }, // 26 blu
  { color: '#a73d63', ink: 'white' }, // 27 lampone
  { color: '#6b599b', ink: 'white' }, // 28 viola
  { color: '#103536', ink: 'white' }, // 29 verde scuro
]

/** Le tinte di ciò che nessuno ha ancora dipinto (AS-16, AS-17), nell'ordine: pavimento e pareti della sala, delle stanze di servizio, e i muri di fuori. */
export const START_TINTS = { sales: { floor: 3, walls: 1 }, back: { floor: 4, walls: 0 }, outside: 0 } as const

/** Il colore della scritta scura (AS-21). */
export const DARK_INK = '#103536'

/** I sei colori fra cui se ne scelgono due per il negozio (PA-21), nell'ordine in cui si vedono. */
export const COMPANY_TINTS = [24, 25, 26, 27, 28, 29] as const
export type CompanyTint = (typeof COMPANY_TINTS)[number]
