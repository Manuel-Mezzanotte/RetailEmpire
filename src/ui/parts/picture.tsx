'use client'

import { cn } from 'cn'
import { createContext, use, type ReactNode } from 'react'

const TONES = {
  plain: '',
  /** Soldi che entrano, soldi che escono o zero pezzi, vendite mancate. */
  gain: 'bg-picture-gain', loss: 'bg-picture-loss', missed: 'bg-picture-missed',
  /** Dietro il proprietario, e dentro una tessera scelta. */
  you: 'bg-picture-you', white: 'bg-white',
  /** Dentro un tasto scelto, fatto d'immagine: il giallo chiaro delle tavole. */
  chosen: 'bg-picture-chosen',
  /** Una parete e il pavimento, dietro chi ci sta in piedi. */
  floor: 'bg-[linear-gradient(180deg,#dfeaf2_0_73%,#c9d8e3_73%)]',
} as const
export type PictureTone = keyof typeof TONES

interface PictureProps {
  /** Una `Miniature` o una `Photo`; un'icona grande solo se non c'è un'immagine vera. */
  readonly children?: ReactNode
  readonly tone?: PictureTone
  /** Quanto è grande: `h-24`, `h-full`, `w-16 h-12`. */
  readonly className?: string
}

/** Il riquadro di un'immagine, dentro una tessera. Ciò che sporge si taglia. */
export function Picture({ children, tone = 'plain', className }: PictureProps) {
  return <div data-picture className={cn('picture', TONES[tone], className)}>{children}</div>
}

/**
 * Le foto del gioco, prese dal gioco: dove si parla di un posto o di una cosa che non è nel catalogo. Il fuoco, `at`, è la parte che conta.
 * `whole`: una cosa ritagliata, che si vede intera, con il suo margine; serve dove una `Cutout` non può arrivare: dal menu, senza un negozio aperto, e per il camion con il portellone aperto.
 */
const PHOTOS = {
  truck: { file: 'truck', at: '50% 50%' },
  openTruck: { file: 'truck-open', whole: 'inset-[3%]' },
  crates: { file: 'crates', at: '20% 40%' },
  stockroom: { file: 'stockroom', at: '50% 50%' },
  line: { file: 'line', at: '20% 60%' },
  sign: { file: 'sign', at: '50% 14%' },
  floor: { file: 'floor', at: '50% 50%' },
  owner: { file: 'owner', at: '50% 34%' },
  checkout: { file: 'checkout', whole: 'inset-[6%]' }, door: { file: 'door', whole: 'inset-[6%]' }, shelf: { file: 'shelf', whole: 'inset-[6%]' },
  basket: { file: 'basket', whole: 'inset-0' }, cart: { file: 'cart', whole: 'inset-0' },
} as const
export type PhotoName = keyof typeof PHOTOS

interface PhotoProps {
  readonly of: PhotoName
  /** Quale parte se ne vede, se quella di solito non basta: `38% 50%`. */
  readonly at?: string
}

/** Quale dei due avatar è il proprietario (PA-23): `owner` ne mostra la foto. Lo dice una volta sola chi apre il negozio, perché in una partita non cambia. */
export const Avatar = createContext<0 | 1>(0)

/** Una foto riempie il suo `Picture`. Accanto c'è sempre scritto che cos'è, quindi chi legge ad alta voce qui non sente niente. */
export function Photo({ of, at }: PhotoProps) {
  const avatar = use(Avatar), photo = PHOTOS[of], { file } = photo, whole = 'whole' in photo && photo.whole
  return <span aria-hidden className={cn('absolute', whole ? ['bg-contain bg-no-repeat', whole] : 'inset-0 bg-cover')} style={{ backgroundImage: `url(/photos/${of === 'owner' ? `${file}-${avatar}` : file}.webp)`, backgroundPosition: at ?? ('at' in photo ? photo.at : '50% 50%') }} />
}

/** La mensola sotto un prodotto: bianca e magenta, come nel negozio. `className` dice quanto è alta. */
export const Shelf = ({ className }: { readonly className?: string }) => (
  <span aria-hidden className={cn('absolute inset-x-0 bottom-0 h-8.5 bg-[linear-gradient(180deg,#fff_0_34%,var(--color-awning)_34%_82%,color-mix(in_srgb,var(--color-awning)_78%,#000)_82%)]', className)} />
)
