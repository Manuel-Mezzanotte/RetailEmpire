'use client'

// Se da qui si può giocare: si guarda prima di chiedere un account (SC-20, docs/TECNICA.md, 7).
import { useSyncExternalStore } from 'react'
import { report } from '../report'

/** Se questo browser sa mostrare il negozio e tenere la partita: il disegno in 3D, i processi separati, la compressione, una memoria per le copie. */
export function browserCanPlay(): boolean {
  if (typeof Worker !== 'function' || typeof CompressionStream !== 'function') return false
  try {
    // un browser può avere la memoria e vietarla a questa pagina: allora fermarsi qui è meglio che perdere una partita
    if (!window.indexedDB) return false
  } catch (error) {
    report(error)
    return false
  }
  const card = document.createElement('canvas').getContext('webgl2')
  // la scheda grafica si restituisce subito: il browser ne concede poche, e una servirà al negozio
  card?.getExtension('WEBGL_lose_context')?.loseContext()
  return card !== null
}

const FINGERS = '(pointer: coarse)'

function onChange(listener: () => void): () => void {
  const fingers = matchMedia(FINGERS)
  fingers.addEventListener('change', listener)
  return () => fingers.removeEventListener('change', listener)
}

/** Se si usa soprattutto con le dita: un telefono o un tablet. Un computer con lo schermo a tocco ha anche un mouse o un trackpad (SC-168). */
export const useFingers = (): boolean => useSyncExternalStore(onChange, () => matchMedia(FINGERS).matches, () => false)
