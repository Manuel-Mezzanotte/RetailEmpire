// I venti suoni, misurati (AS-109…119): nessuno qui li ascolta. Come suonano lo giudica Manuel in `/dev/sounds`.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { orders, paint, type Dish } from '../../src/audio/cookbook'
import { WAYS } from '../../src/audio/mixer'
import { room } from '../../src/audio/room'
import { lucky, RATE, type Samples } from '../../src/audio/synth'
import { SOUNDS } from '../../src/shared/sounds'
import { heard, hits, measure, spectrum } from './measure'

const ROOT = path.resolve(import.meta.dirname, '../..')
/** Tutte le varianti di ogni suono, preparate una volta sola. La stanza si guarda a parte. */
const all = orders().filter(({ dish }) => dish !== 'room').map((order) => ({ ...order, name: `${order.dish} ${order.take}`, samples: paint(order) }))
const first = (dish: Dish): Samples => all.find((sound) => sound.dish === dish)?.samples ?? assert.fail(dish)
const near = (actual: number, wanted: number, by: number, what: string): void => assert.ok(Math.abs(actual - wanted) <= by, `${what}: ${actual}, e doveva essere ${wanted}`)

test('AS-109: ogni suono lo calcola il gioco, e non c’è nessuna registrazione da nessuna parte', () => {
  const files = ['src', 'public', 'art', 'scripts'].flatMap((folder) => readdirSync(path.join(ROOT, folder), { recursive: true }) as string[])
  assert.ok(files.length > 100)
  assert.deepEqual(files.filter((file) => /\.(wav|mp3|ogg|oga|opus|m4a|aac|flac|aiff?|weba|mid|midi)$/i.test(file)), [])
  const code = (readdirSync(path.join(ROOT, 'src/audio'), { recursive: true }) as string[]).filter((file) => file.endsWith('.ts')).map((file) => readFileSync(path.join(ROOT, 'src/audio', file), 'utf8')).join('\n')
  assert.doesNotMatch(code, /\bfetch\(|decodeAudioData|new Audio\(|base64|data:audio/)
  // lo stesso programma dà sempre lo stesso suono
  assert.deepEqual(paint({ dish: 'steps', take: 2 }), paint({ dish: 'steps', take: 2 }))
})

test('AS-119: i venti suoni ci sono tutti, ognuno con le sue varianti', () => {
  const dishes = orders().map(({ dish }) => dish)
  assert.deepEqual(SOUNDS.filter((name) => !dishes.includes(name)), [])
  for (const [name, { takes }] of Object.entries(WAYS)) assert.equal(dishes.filter((dish) => dish === name).length, takes, name)
  // nessuno è la copia di un altro, varianti comprese
  assert.equal(new Set(all.map(({ samples }) => samples.join())).size, all.length)
})

test('ogni suono comincia e finisce a zero, non passa mai il massimo, non ha un fondo fermo ed è morbido', () => {
  for (const { name, samples } of all) {
    const { ends, peak, rest, sharp } = measure(samples)
    assert.deepEqual(ends.map(Math.abs), [0, 0], name)
    assert.ok(peak > 0.02 && peak <= 0.9, `${name}: picco ${peak}`)
    assert.ok(Math.abs(rest) < 1e-4, `${name}: fondo ${rest}`)
    // sopra i 6 kHz c’è pochissimo: niente che graffia
    assert.ok(sharp < 0.03, `${name}: ${(sharp * 100).toFixed(1)}% sopra i 6 kHz`)
    // nessun salto fra un campione e il successivo: quelli fanno «tac»
    assert.ok(Math.abs(samples[1]) < 0.02 && Math.abs(samples[samples.length - 2]) < 0.001, name)
  }
})

test('AS-110: i suoni sono bassi, e i più frequenti sono i più piano', () => {
  const loud = new Map(all.map(({ dish, samples }) => [dish, heard(samples)]))
  const of = (dish: Dish): number => loud.get(dish) ?? assert.fail(dish)
  for (const [dish, level] of loud) assert.ok(level < -18 && level > -45, `${dish}: ${level}`)
  const order: readonly Dish[] = ['steps', 'shelf', 'crate', 'scanner', 'entranceDoor', 'sale']
  for (let i = 1; i < order.length; i++) assert.ok(of(order[i]) > of(order[i - 1]) + 1, `${order[i]} dev'essere più forte di ${order[i - 1]}`)
  // un passo è molto più piano di tutto il resto, e non ha tonfi: sotto i 250 Hz non c'è quasi niente (decisione 82)
  for (const [dish, level] of loud) if (dish !== 'steps') assert.ok(level > of('steps') + 8, `${dish} e i passi: ${level} e ${of('steps')}`)
  for (const { dish, name, samples } of all) {
    if (dish !== 'steps') continue
    const power = spectrum(samples, 0, 8_192), low = power.slice(0, Math.round(250 * 8_192 / RATE)).reduce((sum, x) => sum + x, 0) / power.reduce((sum, x) => sum + x, 0)
    assert.ok(low < 0.05, `${name}: ${(100 * low).toFixed(1)}% sotto i 250 Hz`)
  }
  // l’incasso è il più forte fra i suoni del negozio; «Urgente» si sente più di «Attenzione»
  assert.ok(of('urgent') > of('warning') + 1)
})

test('AS-113: niente ronzii: ogni suono finisce, e nessuno gira in tondo', () => {
  for (const { name, samples } of all) {
    assert.ok(samples.length / RATE <= 3.5, `${name}: ${samples.length / RATE} secondi`)
    const { peak } = measure(samples), tail = samples.subarray(-RATE / 200).reduce((most, x) => Math.max(most, Math.abs(x)), 0)
    assert.ok(tail < peak / 50, `${name}: alla fine è ancora ${tail / peak}`)
  }
  const speaker = readFileSync(path.join(ROOT, 'src/audio/speaker.ts'), 'utf8')
  assert.doesNotMatch(speaker, /loop/)
})

test('AS-119: l’apertura sale di tre note e la chiusura le scende; «Attenzione» sono due note, «Urgente» tre e più alte', () => {
  const notes = (dish: Dish): number[] => hits(first(dish)).map(({ hz }) => hz), close = (dish: Dish, from: number, wanted: readonly number[]): void => {
    const found = notes(dish).slice(from)
    assert.equal(found.length, wanted.length, `${dish}: ${found}`)
    wanted.forEach((hz, i) => near(found[i], hz, 24, `${dish}, nota ${i + 1}`))
  }
  // tre scatti delle luci, poi do, mi, sol
  close('shopOpen', 3, [523, 659, 784])
  close('shopClose', 0, [784, 659, 523])
  close('warning', 0, [440, 587])
  close('urgent', 0, [880, 880, 1_175])
  // l'accordo si apre dal basso
  const chord = notes('levelUp')
  assert.deepEqual(chord, chord.toSorted((a, b) => a - b))
  assert.equal(chord.length, 6)
})
test('AS-119: la porta è un din don di due note che scendono, la e mi, e nient’altro', () => {
  for (const { dish, name, samples } of all) {
    if (dish !== 'entranceDoor') continue
    const found = hits(samples)
    assert.equal(found.length, 2, `${name}: ${found.map(({ hz }) => hz)}`)
    near(found[0].hz, 880, 24, name)
    near(found[1].hz, 659, 24, name)
    assert.ok(samples.length / RATE < 2 && measure(samples).sharp < 0.01, name)
  }
})
test('AS-119: «Non si può» e il cantiere sono due colpi, il montaggio pochi, e il bip è corto e basso', () => {
  for (const { dish, name, samples } of all) {
    const blows = hits(samples).length
    if (dish === 'denied' || dish === 'construction') assert.equal(blows, 2, name)
    if (dish === 'build') assert.ok(blows >= 3 && blows <= 5, `${name}: ${blows}`)
    if (dish === 'construction') assert.ok(samples.length / RATE < 0.3, 'se ne mettono dieci di fila')
    if (dish === 'scanner') {
      const { fades, strongest } = measure(samples)
      assert.ok(fades < 0.15 && strongest < 1_000, `${name}: ${fades} s, ${strongest} Hz`)
    }
    // sordi: quasi tutto sotto i 600 Hz
    if (dish === 'denied' || dish === 'truck' || dish === 'crate') assert.ok(measure(samples).middle < 700, `${name}: ${measure(samples).middle} Hz`)
  }
})
test('AS-119: l’incasso ha il cassetto e la moneta, e canta due note che salgono, sol e do', () => {
  const found = hits(first('sale')), thud = found.find(({ hz }) => hz < 250) ?? assert.fail('manca il tonfo del cassetto')
  const notes = found.filter(({ at }) => at > thud.at + 0.02).map(({ hz }) => hz)
  assert.equal(notes.length, 2, `${notes}`)
  near(notes[0], 784, 24, 'sol')
  near(notes[1], 1_047, 24, 'do')
  // dopo il tonfo si apre la fascia in cui suona la moneta: è almeno il 2% di ciò che si sente in quel momento
  const power = spectrum(first('sale'), Math.round((thud.at + 0.08) * RATE), 8_192)
  const coin = power.filter((_, i) => i * RATE / 8_192 > 2_950 && i * RATE / 8_192 < 3_600).reduce((sum, x) => sum + x, 0) / power.reduce((sum, x) => sum + x, 0)
  assert.ok(coin > 0.02, `la moneta è solo lo ${(100 * coin).toFixed(2)}%`)
})

test('la stanza è corta, e non cambia quanto è forte un suono', () => {
  const [left, right] = [room(lucky(1)), room(lucky(2))]
  near(left.reduce((sum, x) => sum + x * x, 0), 1, 1e-3, 'energia')
  assert.ok(left.length / RATE < 0.6)
  assert.notDeepEqual(left, right)
})
