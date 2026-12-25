// Un comando ferma solo ciò che è suo: `npm run showcase` riconosce la vetrina di prima dalla porta e dalla cartella in cui lavora.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, realpathSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { until } from '../../scripts/app/commands'
import { listenersOn, stopOwn } from '../../scripts/app/listeners'

const newFolder = () => realpathSync(mkdtempSync(path.join(tmpdir(), 'retail-empire-listeners-')))
const freePort = () => new Promise<number>((resolve) => {
  const server = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address() as net.AddressInfo
    server.close(() => resolve(port))
  })
})

test('chi ascolta su una porta si ferma dal suo numero, e solo se lavora nella cartella giusta', async () => {
  const mine = newFolder(), other = newFolder(), port = await freePort()
  assert.deepEqual(await stopOwn(mine, port), [], 'su una porta libera non c’è niente da fermare')

  const program = spawn(process.execPath, ['-e', `require('node:http').createServer().listen(${port}, '127.0.0.1')`], { cwd: other, stdio: 'ignore' })
  try {
    await until('Accendere il programma', () => Promise.resolve(listenersOn(port).length === 1))
    assert.deepEqual(listenersOn(port), [{ pid: program.pid, folder: other }])
    await assert.rejects(stopOwn(mine, port), (error: Error) => error.message.includes(`${program.pid}, che lavora in ${other}`))
    assert.equal(listenersOn(port).length, 1, 'quello di un altro resta acceso')

    assert.deepEqual(await stopOwn(other, port), [program.pid])
    assert.deepEqual(listenersOn(port), [])
  } finally {
    program.kill('SIGKILL')
  }
})
