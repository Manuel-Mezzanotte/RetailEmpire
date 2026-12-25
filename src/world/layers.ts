// Disegni fatti dal gioco, uno per strato di una texture sola: etichette, visi e scritte (docs/tecnica/negozio-3d.md, 4.3). Uno strato a
// testa, così i colori vicini non si mescolano. Il canvas passa alla scheda senza mai essere riletto.
import { CanvasTexture, ClampToEdgeWrapping, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import type { WebGLRenderer } from 'three'

const SHARP = 8

export class Layers {
  readonly texture: DataArrayTexture
  private readonly canvas = document.createElement('canvas')
  private readonly pen: CanvasRenderingContext2D
  private readonly source: CanvasTexture

  /**
   * `count` disegni di `size` × `size` punti. Con `high` sono strisce alte così, che si vedono sempre grandi come sono: non servono le copie
   * rimpicciolite.
   */
  constructor(private readonly gl: WebGLRenderer, private readonly size: number, private readonly count: number, private readonly high: number | null = null) {
    this.canvas.width = size
    this.canvas.height = high ?? size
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
    this.texture = new DataArrayTexture(null, size, high ?? size, count)
    this.texture.colorSpace = SRGBColorSpace
    this.texture.minFilter = high === null ? LinearMipmapLinearFilter : LinearFilter
    this.texture.magFilter = LinearFilter
    this.texture.anisotropy = high === null ? SHARP : 1
    // un'etichetta gira intorno a una bottiglia e si ripete; in alto e in basso no
    this.texture.wrapS = high === null ? RepeatWrapping : ClampToEdgeWrapping
    this.texture.wrapT = ClampToEdgeWrapping
    this.texture.premultiplyAlpha = true
    this.texture.generateMipmaps = high === null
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
    for (let layer = 0; layer < this.count; layer++) this.one(layer, (pen) => paint(pen, layer, this.size), layer === this.count - 1)
  }
  /** Ridisegna uno strato solo. `last`: è l'ultimo di un giro, e le copie rimpicciolite si fanno una volta sola, alla fine. */
  one(layer: number, paint: (pen: CanvasRenderingContext2D) => void, last = true): void {
    const { gl, pen, source, texture } = this
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, this.canvas.width, this.canvas.height)
    paint(pen)
    texture.generateMipmaps = last && this.high === null
    gl.copyTextureToTexture(source, texture, null, new Vector3(0, 0, layer))
  }
  dispose(): void {
    this.source.dispose()
    this.texture.dispose()
  }
}
