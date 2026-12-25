import { onButton } from '../keys'
import { Button, ButtonRow } from './button'

/** Una delle risposte di una conferma o di un avviso: che cosa c'è scritto sul pulsante, e che cosa fa. */
export interface Choice {
  readonly text: string
  readonly onClick: () => void
  /** Perché non si può premere (SC-10). */
  readonly why?: string | null
  /** Che cosa succede mentre si aspetta il sito (SC-12). */
  readonly doing?: string | null
}

/** Le due risposte in fondo, la principale a destra. */
export function Choices({ main, other }: { readonly main?: Choice; readonly other?: Choice }) {
  if (!main && !other) return null
  // mentre si aspetta il sito non si torna più indietro: che cosa succede lo dice il pulsante accanto
  const waiting = main?.doing ? other?.text : other?.doing
  return (
    <ButtonRow>
      {other && <Button tone="quiet" onClick={other.onClick} why={other.why} doing={waiting}>{other.text}</Button>}
      {main && <Button onClick={main.onClick} why={main.why} doing={main.doing}>{main.text}</Button>}
    </ButtonRow>
  )
}

/** Invio preme il pulsante scelto con Tab, e a quello ci pensa il browser; se non ce n'è uno, il principale (SC-165). Dice se l'ha usato. */
export function enterPresses(event: KeyboardEvent, main: Choice | undefined): boolean {
  if (event.key !== 'Enter' || !main || onButton(event)) return false
  // Invio tenuto premuto sul pulsante di prima non risponde anche a questa domanda
  if (!event.repeat && !main.why && !main.doing) main.onClick()
  return true
}
