'use client'

import { cn } from 'cn'
import { createContext, use, type ReactNode } from 'react'

const TONES = {
  plain: '',
  /** Soldi che entrano, soldi che escono o zero pezzi, vendite mancate. */
  gain: 'bg-picture-gain', loss: 'bg-picture-loss', missed: 'bg-picture-missed',
  /** Dietro il proprietario, e dentro una tessera scelta. */
  you: 'bg-picture-you', white: 'bg-white',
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

/** Le foto del gioco, prese dal gioco: dove si parla di un posto o di una cosa che non è nel catalogo. Il fuoco è la parte che conta. */
const PHOTOS = {
  truck: { file: 'truck', at: '50% 50%' },
  crates: { file: 'crates', at: '20% 40%' },
  stockroom: { file: 'stockroom', at: '50% 50%' },
  line: { file: 'line', at: '20% 60%' },
  sign: { file: 'sign', at: '50% 14%' },
  floor: { file: 'floor', at: '50% 50%' },
  owner: { file: 'owner', at: '50% 34%' },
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
export function Photo({ of, at = PHOTOS[of].at }: PhotoProps) {
  const avatar = use(Avatar), { file } = PHOTOS[of]
  return <span aria-hidden className="absolute inset-0 bg-cover" style={{ backgroundImage: `url(/photos/${of === 'owner' ? `${file}-${avatar}` : file}.webp)`, backgroundPosition: at }} />
}

/** La mensola sotto un prodotto: bianca e magenta, come nel negozio. `className` dice quanto è alta. */
export const Shelf = ({ className }: { readonly className?: string }) => (
  <span aria-hidden className={cn('absolute inset-x-0 bottom-0 h-8.5 bg-[linear-gradient(180deg,#fff_0_34%,var(--color-awning)_34%_82%,#a91f51_82%)]', className)} />
)
