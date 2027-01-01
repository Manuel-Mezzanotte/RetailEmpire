// I suoni del gioco: uno solo per tutta la pagina, perché il motore dei suoni resta acceso fra il menu e il negozio.
import { createSounds, type Speaker } from '@/audio'
import type { Sounds } from '@/shared/sounds'
import { keptVolumes } from './settings/volumes'

export const sounds: Speaker = createSounds()
// i volumi scelti l'altra volta valgono dal primo suono (SC-155); chi prepara la pagina sul sito un browser non ce l'ha
if (typeof window !== 'undefined') sounds.volumes(keptVolumes().now)

/** Il browser è muto fino al primo clic o tasto (AS-117). Si ascoltano anche i seguenti: se il motore si è fermato, riparte. */
export function wakeOnTouch(sounds: Sounds): () => void {
  const wake = (): void => sounds.wake()
  // `capture`: anche un clic che un pulsante tiene per sé
  window.addEventListener('pointerdown', wake, { capture: true })
  window.addEventListener('keydown', wake, { capture: true })
  return () => {
    window.removeEventListener('pointerdown', wake, { capture: true })
    window.removeEventListener('keydown', wake, { capture: true })
  }
}

/** Dopo quanti millesimi il motore si costruisce anche se la pagina ha ancora da fare. */
const AT_LATEST = 1_000
/** Appena la pagina è disegnata e non ha altro da fare. Dà indietro come rinunciare. */
function whenIdle(run: () => void): () => void {
  if ('requestIdleCallback' in window) {
    const waiting = requestIdleCallback(run, { timeout: AT_LATEST })
    return () => cancelIdleCallback(waiting)
  }
  const waiting = setTimeout(run, AT_LATEST / 4)
  return () => clearTimeout(waiting)
}

/**
 * Prima del negozio, dall'accesso al menu: il motore si costruisce mentre la pagina si apre, con i suoni, e il primo clic lo accende soltanto.
 * *Perché:* costruirlo ferma la pagina per due decimi di secondo, e al primo clic si vedrebbe; e preparati lì, i primi suoni si perderebbero. A pagina nascosta il motore si ferma (AS-116); nel negozio ci pensa chi apre la partita.
 */
export function prepareSounds(sounds: Speaker): () => void {
  const stop = wakeOnTouch(sounds), giveUp = whenIdle(() => sounds.warmUp()), look = (): void => sounds.hush(document.hidden ? 'all' : 'none')
  document.addEventListener('visibilitychange', look)
  return () => {
    stop()
    giveUp()
    document.removeEventListener('visibilitychange', look)
  }
}
