// Le persone delle prove: un nome che comincia per `prova-` e una password a caso, che non si scrive da nessuna parte.
import { randomBytes } from 'node:crypto'

export interface Person {
  readonly email: string
  readonly username: string
  readonly password: string
}
export function somebody(): Person {
  const username = `prova-${randomBytes(4).toString('hex')}`
  return { username, email: `${username}@example.com`, password: randomBytes(12).toString('base64url') }
}
