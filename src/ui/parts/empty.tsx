'use client'

import { Button } from './button'

interface EmptyProps {
  /** Che cosa ci sarà qui. */
  readonly children: string
  /** Un pulsante solo, che porta a farlo succedere; se non serve, niente. */
  readonly action?: { readonly text: string; readonly onClick: () => void }
}

/** Una pagina vuota dice che cosa ci sarà (SC-11). */
export function Empty({ children, action }: EmptyProps) {
  return (
    <div className="grid h-full flex-1 place-content-center justify-items-center gap-4 p-6 text-center">
      <p className="max-w-prose text-lg text-balance text-muted-foreground">{children}</p>
      {action && <Button tone="main" onClick={action.onClick}>{action.text}</Button>}
    </div>
  )
}
