// Caricato prima di ogni prova: qualsiasi uscita verso la rete la fa fallire subito. Da AI Giants.
// - `fetch`: sempre vietato;
// - ogni altro collegamento (http, https, database, qualunque pacchetto): vietato tranne verso questo computer. Il
//   database delle prove sta qui.
import dgram from 'node:dgram'
import dns from 'node:dns'
import { syncBuiltinESMExports } from 'node:module'
import net from 'node:net'

const LOOPBACK = new Set(['127.0.0.1', '::1', '[::1]', 'localhost', ''])

export class NetworkForbidden extends Error {
  constructor(where: string) {
    super(`Rete vietata nelle prove: ${where}`)
  }
}

function guard(host: string): void {
  if (!LOOPBACK.has(host)) throw new NetworkForbidden(host)
}

globalThis.fetch = ((input: string | URL | Request) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return Promise.reject(new NetworkForbidden(url))
}) as typeof fetch

// Tutto ciò che si collega passa da qui, http e https compresi. `net.connect` chiama questa funzione con gli argomenti
// già raccolti in un elenco: [opzioni, funzione].
const connect = net.Socket.prototype.connect as (...args: unknown[]) => net.Socket
net.Socket.prototype.connect = function (this: net.Socket, ...args: unknown[]) {
  const first = Array.isArray(args[0]) ? (args[0] as unknown[])[0] : args[0]
  if (first && typeof first === 'object') {
    const options = first as { host?: string; path?: string | null }
    if (!options.path) guard(options.host ?? '')
  } else if (typeof args[1] === 'string') guard(args[1])
  return connect.apply(this, args)
} as typeof net.Socket.prototype.connect

// chiedere l'indirizzo di un nome è già uscire in rete
const lookup = dns.lookup as (...args: unknown[]) => void
dns.lookup = ((...args: unknown[]) => {
  guard(String(args[0]))
  lookup(...args)
}) as typeof dns.lookup
const lookupPromise = dns.promises.lookup as (...args: unknown[]) => Promise<unknown>
dns.promises.lookup = ((...args: unknown[]) => {
  guard(String(args[0]))
  return lookupPromise(...args)
}) as typeof dns.promises.lookup
dgram.createSocket = (() => {
  throw new NetworkForbidden('un pacchetto UDP')
}) as typeof dgram.createSocket

syncBuiltinESMExports()
