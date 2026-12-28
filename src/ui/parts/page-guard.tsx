'use client'

import { Component, type ReactNode } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { report } from '../report'
import { Button } from './button'

interface PageGuardProps {
  readonly children: ReactNode
  /** Che cosa si vede quando si rompe, se la frase da sola non basta: una scheda ha la sua cornice. */
  readonly instead?: (retry: () => void) => ReactNode
}

/** Una pagina che si rompe non ferma le altre, né il negozio: al suo posto si legge che si è fermata, e si può riprovare (SC-193). */
export class PageGuard extends Component<PageGuardProps, { readonly broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError(): { broken: boolean } { return { broken: true } }
  override componentDidCatch(error: unknown): void { report(error) }
  override render(): ReactNode {
    const { children, instead } = this.props, retry = (): void => this.setState({ broken: false })
    if (!this.state.broken) return children
    return instead ? instead(retry) : <Broken onRetry={retry} />
  }
}

/** La stessa frase in una riga sola, per ciò che sta sopra una barra. */
export function BrokenRow({ onRetry }: { readonly onRetry: () => void }) {
  const { words, buttons } = useTexts(parts)
  return (
    <div role="alert" className="flex items-center gap-3 rounded-xl on-bar py-1 pr-1 pl-3 text-sm font-semibold">
      <p>{words.pageBroken}</p>
      <Button onClick={onRetry}>{buttons.retry}</Button>
    </div>
  )
}

function Broken({ onRetry }: { readonly onRetry: () => void }) {
  const { words, buttons } = useTexts(parts)
  return (
    <div role="alert" className="grid h-full min-h-32 place-content-center justify-items-center gap-3 p-4 text-center">
      <p className="font-semibold">{words.pageBroken}</p>
      <Button onClick={onRetry}>{buttons.retry}</Button>
    </div>
  )
}
