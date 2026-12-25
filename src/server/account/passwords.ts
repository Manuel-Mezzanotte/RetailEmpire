// Una password non si conserva: si conserva ciò che ne fa scrypt, da cui non si torna indietro (docs/tecnica/salvataggi.md, 7).
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { Refused } from '../http'

interface Cost {
  readonly ln: number   // quante volte si raddoppia il lavoro: 2^ln
  readonly r: number
  readonly p: number
}
/** Uno dei gruppi di numeri consigliati da OWASP: circa 111 ms e 32 MB per password. */
const COST: Cost = { ln: 15, r: 8, p: 3 }
const SALT_BYTES = 16
const KEY_BYTES = 32
/** Ciò che si conserva dice da sé con quali numeri è fatto: così un giorno si possono alzare. */
const STORED = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([\w-]+)\$([\w-]+)$/

export interface Passwords {
  readonly hash: (password: string) => Promise<string>
  readonly verify: (what: { readonly hash: string; readonly password: string }) => Promise<boolean>
}

/** Insieme se ne calcolano quattro: quaranta accessi nello stesso istante chiederebbero più di 1 GB. Gli altri aspettano al massimo 6 secondi. */
export function createPasswords(inTurn = createQueue(4, 200)): Passwords {
  return {
    async hash(password) {
      const salt = randomBytes(SALT_BYTES), { ln, r, p } = COST
      const key = await inTurn(() => derive(password, salt, COST, KEY_BYTES))
      return `$scrypt$ln=${ln},r=${r},p=${p}$${salt.toString('base64url')}$${key.toString('base64url')}`
    },
    async verify({ hash, password }) {
      const [, ln, r, p, salt, key] = STORED.exec(hash) ?? []
      if (!key) throw new Error('una password è conservata in un modo che non si conosce')
      const right = Buffer.from(key, 'base64url')
      const given = await inTurn(() => derive(password, Buffer.from(salt, 'base64url'), { ln: Number(ln), r: Number(r), p: Number(p) }, right.length))
      return timingSafeEqual(given, right)
    },
  }
}

function derive(password: string, salt: Buffer, { ln, r, p }: Cost, bytes: number): Promise<Buffer> {
  const N = 2 ** ln
  return new Promise((resolve, reject) => {
    // la stessa lettera accentata si può scrivere in due modi: `normalize` li rende uguali, qualunque sia la tastiera
    // Node di suo si ferma a 32 MB, che per questi numeri non bastano di pochissimo
    scrypt(password.normalize('NFKC'), salt, bytes, { N, r, p, maxmem: 256 * N * r }, (error, key) => { if (error) reject(error); else resolve(key) })
  })
}

/** Una fila: `together` lavori insieme, gli altri aspettano il loro turno. Se ne aspettano già `waiting`, si dice subito di no. */
export function createQueue(together: number, waiting: number) {
  let busy = 0
  const line: (() => void)[] = []
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (busy < together) busy++
    else if (line.length >= waiting) throw new Refused({ code: 'BUSY' }, 2)
    // chi finisce lascia il suo posto al primo che aspetta: `busy` resta uguale
    else await new Promise<void>((go) => line.push(go))
    try {
      return await work()
    } finally {
      const next = line.shift()
      if (next) next()
      else busy--
    }
  }
}
