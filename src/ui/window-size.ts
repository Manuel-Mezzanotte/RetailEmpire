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

/** Quanti riquadri stanno in una pagina di arredi o di prodotti (SC-170): 4 × 2 fino a 1280 × 720, 6 × 3 a 1920 × 1080. */
export const gridFor = ({ width, height }: Size): { readonly columns: number; readonly rows: number } =>
  ({ columns: width >= 1840 ? 6 : width >= 1560 ? 5 : 4, rows: height >= 1000 ? 3 : 2 })

/** Se la finestra di adesso basta per giocare. */
export const windowFits = (): boolean => fits({ width: window.innerWidth, height: window.innerHeight })
export const useWindowFits = (): boolean => useSyncExternalStore(onResize, windowFits, () => true)
