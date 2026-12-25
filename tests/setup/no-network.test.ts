import assert from 'node:assert/strict'
import dgram from 'node:dgram'
import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { test } from 'node:test'
import { NetworkForbidden } from './no-network'

/** L'errore che arriva, sia lanciato subito sia mandato dal collegamento. */
function failure(start: () => NodeJS.EventEmitter): Promise<unknown> {
  return new Promise((resolve) => {
    try {
      start().once('error', resolve)
    } catch (error) {
      resolve(error)
    }
  })
}

test('nessuna prova può uscire in rete, da qualunque parte ci provi', async () => {
  // indirizzi che non esistono: se il controllo non ci fosse, l'errore sarebbe un altro
  await assert.rejects(fetch('https://example.invalid/'), NetworkForbidden)
  assert.ok((await failure(() => http.get('http://example.invalid/'))) instanceof NetworkForbidden)
  assert.ok((await failure(() => https.request({ host: 'example.invalid' }))) instanceof NetworkForbidden)
  assert.ok((await failure(() => net.connect(80, '192.0.2.1'))) instanceof NetworkForbidden)
  assert.ok((await failure(() => net.connect({ port: 5432, host: 'example.invalid' }))) instanceof NetworkForbidden)
  assert.ok((await failure(() => new net.Socket().connect(80, 'example.invalid'))) instanceof NetworkForbidden)
  assert.throws(() => dns.lookup('example.invalid', () => {}), NetworkForbidden)
  assert.throws(() => dgram.createSocket('udp4'), NetworkForbidden)
})

test('verso questo computer invece si può: lì c’è il database delle prove', async () => {
  const server = http.createServer((_, response) => response.end('eccomi'))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as net.AddressInfo
  const text = await new Promise<string>((resolve, reject) => {
    http.get({ port, host: '127.0.0.1' }, (response) => response.setEncoding('utf8').once('data', resolve)).once('error', reject)
  })
  server.close()
  assert.equal(text, 'eccomi')
})
