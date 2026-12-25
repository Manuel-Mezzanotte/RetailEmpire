// Disegni fatti dal gioco, uno per strato di una texture sola: etichette e visi (docs/tecnica/negozio-3d.md, 4.3). Uno strato a testa, così
// i colori vicini non si mescolano. Il canvas passa alla scheda senza mai essere riletto.
import { CanvasTexture, ClampToEdgeWrapping, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import type { WebGLRenderer } from 'three'

const SHARP = 8

export class Layers {
  readonly texture: DataArrayTexture
  private readonly canvas = document.createElement('canvas')
  private readonly pen: CanvasRenderingContext2D
  private readonly source: CanvasTexture

  /** `count` disegni di `size` × `size` punti. */
  constructor(private readonly gl: WebGLRenderer, private readonly size: number, private readonly count: number) {
    this.canvas.width = this.canvas.height = size
    // resta in memoria e non sulla scheda: così passa a ogni strato in un attimo
    const pen = this.canvas.getContext('2d', { willReadFrequently: true })
    if (!pen) throw new Error('questo browser non dà un canvas')
    this.pen = pen
    this.source = new CanvasTexture(this.canvas)
    this.source.colorSpace = SRGBColorSpace
    this.source.flipY = false
    this.source.generateMipmaps = false
    this.source.minFilter = LinearFilter
    this.source.premultiplyAlpha = true
    this.texture = new DataArrayTexture(null, size, size, count)
    this.texture.colorSpace = SRGBColorSpace
    this.texture.minFilter = LinearMipmapLinearFilter
    this.texture.magFilter = LinearFilter
    this.texture.anisotropy = SHARP
    // un'etichetta gira intorno a una bottiglia e si ripete; in alto e in basso no
    this.texture.wrapS = RepeatWrapping
    this.texture.wrapT = ClampToEdgeWrapping
    this.texture.premultiplyAlpha = true
    this.texture.generateMipmaps = true
    this.prepare()
  }
  /** Chiede il posto sulla scheda, senza mandare niente. */
  private prepare(): void {
    this.texture.source.dataReady = false
    this.texture.needsUpdate = true
    this.gl.initTexture(this.texture)
  }

  /** Ridisegna gli strati. `paint` riceve un quadrato vuoto di `size` punti. Da chiamare anche quando la scheda grafica è ripartita. */
  draw(paint: (pen: CanvasRenderingContext2D, layer: number, size: number) => void): void {
    const { gl, pen, size, count, source, texture } = this, at = new Vector3()
    for (let layer = 0; layer < count; layer++) {
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.clearRect(0, 0, size, size)
      paint(pen, layer, size)
      at.z = layer
      // le copie rimpicciolite si fanno una volta sola, alla fine
      texture.generateMipmaps = layer === count - 1
      gl.copyTextureToTexture(source, texture, null, at)
    }
  }
  dispose(): void {
    this.source.dispose()
    this.texture.dispose()
  }
}
