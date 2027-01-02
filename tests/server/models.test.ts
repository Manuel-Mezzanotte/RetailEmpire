import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { brotliCompressSync, brotliDecompressSync } from 'node:zlib'
import { createModels, findModel, readsBrotli, type ModelAnswer } from '../../src/server/models'
import list from '../../public/models/index.json'

// un file qualsiasi, che comincia come un .glb: il sito non lo apre, guarda solo l'elenco
const SHELF = Buffer.from(`glTF${'scaffale '.repeat(500)}`)
const print = (file: Buffer) => createHash('sha256').update(file).digest('hex').slice(0, 8)
const HASH = print(SHELF)
// i fogli delle confezioni, che stanno accanto ai modelli
const SHEETS = Buffer.from(JSON.stringify({ parts: {}, packs: { flour: 'spiga '.repeat(500) } })), SHEETS_HASH = print(SHEETS)

function site(keep = true) {
  const folder = mkdtempSync(path.join(tmpdir(), 'models-'))
  const folders = { models: path.join(folder, 'models'), compressed: path.join(folder, 'compressed'), keep }
  mkdirSync(path.join(folders.models, 'furniture'), { recursive: true })
  mkdirSync(folders.compressed)
  writeFileSync(path.join(folders.models, 'furniture/001.glb'), SHELF)
  // sul disco ma non nell'elenco: il sito non lo deve mandare
  writeFileSync(path.join(folders.models, 'furniture/002.glb'), SHELF)
  writeFileSync(path.join(folders.models, 'secret.txt'), 'segreto')
  const index = (hash: string) => writeFileSync(path.join(folders.models, 'index.json'), JSON.stringify({ blender: '5.3.1', products: {}, packs: { hash: SHEETS_HASH }, files: { 'furniture/001': { hash } } }))
  index(HASH)
  writeFileSync(path.join(folders.models, 'packs.json'), SHEETS)
  for (const file of [SHELF, SHEETS]) writeFileSync(path.join(folders.compressed, `${print(file)}.br`), brotliCompressSync(file))
  return { model: createModels(folders), folders, index }
}

const bytes = ({ body }: ModelAnswer) => body ?? Buffer.alloc(0)

test('TECNICA 14: con l’impronta giusta arriva il modello, e il browser lo tiene per sempre', async () => {
  const response = await site().model(HASH, 'furniture/001.glb', 'gzip')
  assert.equal(response.status, 200)
  assert.equal(response.headers['content-type'], 'model/gltf-binary')
  assert.equal(response.headers['cache-control'], 'public, max-age=31536000, immutable')
  assert.equal(response.headers['content-encoding'], undefined)
  assert.equal(response.headers['set-cookie'], undefined)
  assert.deepEqual(bytes(response), SHELF)
})

test('TECNICA 14: chi legge brotli riceve la versione già compressa, chi non lo legge l’originale', async () => {
  const { model } = site()
  const small = await model(HASH, 'furniture/001.glb', 'gzip, deflate, br, zstd')
  assert.equal(small.headers['content-encoding'], 'br')
  assert.equal(small.headers.vary, 'Accept-Encoding')
  const body = bytes(small)
  assert.ok(body.length < SHELF.length / 10, `${body.length} byte`)
  assert.equal(small.headers['content-length'], String(body.length))
  assert.deepEqual(brotliDecompressSync(body), SHELF)
  assert.equal((await model(HASH, 'furniture/001.glb', undefined)).headers['content-encoding'], undefined)
})

test('TECNICA 14: se la versione compressa manca, chi legge brotli riceve l’originale', async () => {
  const { folders } = site()
  const response = await createModels({ ...folders, compressed: path.join(folders.compressed, 'nowhere') })(HASH, 'furniture/001.glb', 'gzip, br')
  assert.equal(response.status, 200)
  assert.equal(response.headers['content-encoding'], undefined)
  assert.deepEqual(bytes(response), SHELF)
})

test('TECNICA 14: con un’impronta vecchia si risponde «non trovato», mai con il modello nuovo', async () => {
  const { model, index } = site()
  for (const hash of ['00000000', HASH.toUpperCase(), '', `${HASH}0`]) {
    const response = await model(hash, 'furniture/001.glb', 'br')
    assert.equal(response.status, 404, hash)
    assert.equal(response.headers['cache-control'], 'no-store')
    assert.equal(bytes(response).length, 0)
  }
  // il modello cambia a sito acceso: da lì in poi vale solo l'impronta nuova
  await new Promise((resolve) => setTimeout(resolve, 5))
  index('abcdef12')
  assert.equal((await model(HASH, 'furniture/001.glb', 'br')).status, 404)
  assert.equal((await model('abcdef12', 'furniture/001.glb', 'gzip')).status, 200)
})

test('TECNICA 14: i fogli delle confezioni viaggiano come un modello: compressi, per sempre, e mai con l’impronta di un altro', async () => {
  const { model } = site(), small = await model(SHEETS_HASH, 'packs.json', 'gzip, br')
  assert.deepEqual([small.status, small.headers['content-type'], small.headers['content-encoding'], small.headers['cache-control']], [200, 'application/json', 'br', 'public, max-age=31536000, immutable'])
  assert.deepEqual(brotliDecompressSync(bytes(small)), SHEETS)
  assert.deepEqual(bytes(await model(SHEETS_HASH, 'packs.json', undefined)), SHEETS)
  for (const [hash, name] of [[HASH, 'packs.json'], ['00000000', 'packs.json'], ['', 'packs.json'], [SHEETS_HASH, 'packs.glb'], [SHEETS_HASH, 'furniture/001.glb'], [SHEETS_HASH, 'furniture/packs.json']]) assert.equal((await model(hash, name, 'br')).status, 404, `${hash}/${name}`)
  // anche quelli veri
  assert.equal((await findModel(list.packs.hash, 'packs.json', 'br')).status, 200)
})

test('TECNICA 14: il sito manda solo i nomi scritti nell’elenco', async () => {
  const { model } = site()
  for (const name of ['furniture/002.glb', 'furniture/001', 'furniture/001.br', 'secret.txt', 'index.json', '../models/furniture/001.glb', 'furniture/../furniture/001.glb', '__proto__.glb', 'toString.glb', 'constructor.glb', '.glb', '']) {
    assert.equal((await model(HASH, name, 'br')).status, 404, name)
  }
})

test('in sviluppo non si tiene niente: un modello rifatto si vede subito', async () => {
  assert.equal((await site(false).model(HASH, 'furniture/001.glb', 'br')).headers['cache-control'], 'no-store')
  // anche i modelli veri: queste prove non girano nel sito costruito
  const [[name, { hash }]] = Object.entries(list.files), { status, headers } = await findModel(hash, `${name}.glb`, 'br')
  assert.deepEqual([status, headers['cache-control']], [200, 'no-store'])
})

test('si riconosce chi legge brotli da ciò che scrive il browser', () => {
  for (const yes of ['br', 'gzip, deflate, br, zstd', 'gzip,BR', 'br;q=0.5', 'gzip;q=1.0, br;q=0.001']) assert.ok(readsBrotli(yes), yes)
  for (const no of [undefined, '', 'gzip', 'gzip, brotli', 'br;q=0', 'br;q=0.000', 'zbr', '*', 'identity']) assert.ok(!readsBrotli(no), String(no))
})
