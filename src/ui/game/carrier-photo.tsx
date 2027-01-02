'use client'

import { useEffect, useState } from 'react'
import { report } from '../report'
import { repaint } from './repaint'
import { useShop } from './shop'

interface CarrierPhotoProps { readonly of: 'basket' | 'cart' }

/** Le foto già ridipinte. Un negozio ha due colori soli, e si cambiano di rado: sono sempre poche. */
const painted = new Map<string, Promise<string>>()

/** Il cestino, o il carrello, con la spesa dentro e nei colori che ha in questo negozio: sta dentro un riquadro, come una `Photo`. */
export function CarrierPhoto({ of }: CarrierPhotoProps) {
  const { company: { main, second } } = useShop(), [ready, setReady] = useState<string | null>(null)
  useEffect(() => {
    let isGone = false
    const key = `${of} ${main} ${second}`, answer = painted.get(key) ?? paint(of, { main, second })
    painted.set(key, answer)
    answer.then((address) => { if (!isGone) setReady(address) }).catch((error: unknown) => {
      // alla prossima volta si riprova
      painted.delete(key)
      report(error)
    })
    return () => { isGone = true }
  }, [of, main, second])
  return <span aria-hidden data-carrier={of} className="absolute inset-0 bg-contain bg-center bg-no-repeat" style={ready === null ? undefined : { backgroundImage: `url(${ready})` }} />
}

async function paint(of: 'basket' | 'cart', colors: { readonly main: number; readonly second: number }): Promise<string> {
  const photo = new Image()
  photo.src = `/photos/${of}.webp`
  await photo.decode()
  const { naturalWidth: width, naturalHeight: height } = photo, canvas = new OffscreenCanvas(width, height), pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) throw new Error('il browser non dà una tela per ridipingere le foto')
  pen.drawImage(photo, 0, 0)
  const pixels = pen.getImageData(0, 0, width, height)
  repaint(pixels.data, width, height, of, colors)
  pen.putImageData(pixels, 0, 0)
  const ready = new Image()
  ready.src = URL.createObjectURL(await canvas.convertToBlob({ type: 'image/png' }))
  // già letta: chi la mette in pagina non vede un lampo
  await ready.decode()
  return ready.src
}
