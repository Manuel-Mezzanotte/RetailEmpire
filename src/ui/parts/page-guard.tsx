'use client'

import { Component, type ReactNode } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { report } from '../report'
import { Button } from './button'

/** Una pagina che si rompe non ferma le altre, né il negozio: al suo posto si legge che si è fermata, e si può riprovare (SC-193). */
export class PageGuard extends Component<{ readonly children: ReactNode }, { readonly broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError(): { broken: boolean } { return { broken: true } }
  override componentDidCatch(error: unknown): void { report(error) }
  override render(): ReactNode {
    return this.state.broken ? <Broken onRetry={() => this.setState({ broken: false })} /> : this.props.children
  }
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
