// Il sole e le ombre (docs/tecnica/negozio-3d.md, 5.3).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DirectionalLight } from 'three'
import { Light } from '../../src/world/light'
import { LEVELS } from '../../src/world/quality'

test('negozio-3d, 5.3: l’ombra resta attaccata ai piedi delle cose, e arretra di mezzo centimetro con qualunque terreno', () => {
  for (const [width, depth] of [[24, 18], [60, 50], [120, 100]]) {
    const light = new Light(LEVELS.high)
    light.cover({ minX: 0, maxX: width, minZ: 0, maxZ: depth })
    const { bias, camera } = light.group.children.map((one) => (one as DirectionalLight).shadow).filter(Boolean)[0]
    assert.ok(Math.abs(-bias * (camera.far - camera.near) - 0.005) < 1e-6, `${width} × ${depth}: ${(-bias * (camera.far - camera.near) * 100).toFixed(2)} cm`)
  }
})
