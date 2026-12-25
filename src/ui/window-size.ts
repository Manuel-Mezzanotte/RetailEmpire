'use client'

// Quanto è grande la finestra, e se basta per giocare (SC-169). Sono i punti dentro il browser: con lo zoom diventano di meno, e quindi
// lo zoom conta da solo (SC-173).
import { useSyncExternalStore } from 'react'

interface Size { readonly width: number; readonly height: number }

/** Sotto questa misura le due barre, il tablet e la scheda non ci stanno. */
const SMALLEST: Size = { width: 1152, height: 620 }

/** Se in una finestra così si gioca. */
export const fits = ({ width, height }: Size): boolean => width >= SMALLEST.width && height >= SMALLEST.height

function onResize(listener: () => void): () => void {
  window.addEventListener('resize', listener)
  return () => window.removeEventListener('resize', listener)
}

/** La misura della finestra. Chi la usa si ridisegna mentre la si allarga: per sapere solo se basta c'è `useWindowFits`. */
export function useWindowSize(): Size {
  const width = useSyncExternalStore(onResize, () => window.innerWidth, () => SMALLEST.width)
  const height = useSyncExternalStore(onResize, () => window.innerHeight, () => SMALLEST.height)
  return { width, height }
}

/** Se la finestra di adesso basta per giocare. */
export const useWindowFits = (): boolean =>
  useSyncExternalStore(onResize, () => fits({ width: window.innerWidth, height: window.innerHeight }), () => true)
