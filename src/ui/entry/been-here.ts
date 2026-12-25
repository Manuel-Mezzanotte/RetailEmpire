// Se da questo browser si è già entrati: la prossima volta si vede l'accesso, e non la registrazione (SC-18).
import { report } from '../report'

const KEEP = 'entered'

export function hasBeenHere(): boolean {
  try {
    return localStorage.getItem(KEEP) !== null
  } catch (error) {
    // un browser può vietare la sua memoria: allora è sempre come la prima volta
    report(error)
    return false
  }
}
export function rememberBeingHere(): void {
  try {
    localStorage.setItem(KEEP, 'yes')
  } catch (error) {
    report(error)
  }
}
