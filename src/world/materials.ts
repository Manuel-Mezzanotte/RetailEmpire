// I materiali (docs/tecnica/negozio-3d.md, 4.1 e 8): sono quelli di three.js, a cui si insegna a leggere la zona di colore, l'ombra cotta
// e il posto di ogni cosa. Luce, ombre e colori finali restano quelli di three.js.
import { DoubleSide, GreaterDepth, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, NotEqualStencilFunc, ReplaceStencilOp, ShaderChunk } from 'three'
import type { IUniform, Material, Texture } from 'three'
import type { Level } from './quality'

/** Come una famiglia di cose si mette al suo posto: pezzi di shader, uguali per chi si vede e per chi fa ombra. */
export interface Recipe {
  /** Due ricette diverse hanno nomi diversi: three.js tiene uno shader per nome. */
  readonly name: string
  readonly uniforms: Readonly<Record<string, IUniform>>
  /** Attributi, uniform, funzioni. */
  readonly head: string
  /** Prima di tutto. Deve dare `row`, la riga dei colori. */
  readonly start: string
  /** Gira `objectNormal`. */
  readonly normal: string
  /** Sposta `transformed`, che nasce nel punto del modello. */
  readonly place: string
  /** Dove cade il punto sulla sua etichetta, e in che strato: tre numeri. Senza, niente etichetta. */
  readonly label?: string
  /** La colonna della tabella dei colori, se non è la zona del vertice. */
  readonly column?: string
  /** Per ultimo, letti i colori: può cambiare `vPaint`, `vFinish` e `vShade`. Con `vShade` sotto zero il colore resta così, senza luci né ombre. */
  readonly after?: string
  /** Di quanti metri sembra più vicino, solo per chi sta davanti a chi: sullo schermo il punto non si sposta. */
  readonly ahead?: string
  /** Ciò che il vertice passa al punto, dichiarato in tutti e due. */
  readonly passes?: string
  /** Le funzioni che servono a `drawn`. */
  readonly helpers?: string
  /** Nel punto, prima della luce, per chi ha un disegno suo e non un'etichetta: può cambiare `diffuseColor`. */
  readonly drawn?: string
  /** Nel punto, dopo la luce: può cambiare `outgoingLight` e `diffuseColor.a`. */
  readonly last?: string
}

/** I colori di tutto il negozio: li leggono tutti i materiali. */
export interface Colors { readonly colors: Texture; readonly finish: Texture }

/** Gira un punto o una direzione intorno alla verticale, come three.js. */
export const TURNED = 'vec2 turned(vec2 p, float angle) { float c = cos(angle), s = sin(angle); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }'

/**
 * Il colore e l'ombra cotta di un punto. `centroid`: dove una faccia copre solo l'orlo di un pixel si leggono dentro la faccia. *Perché:* al centro del
 * pixel la faccia non c'è, e il conto va oltre i suoi bordi: su una cornice larga pochi millimetri uscivano puntini scuri. Vale anche per ciò che
 * three.js dichiara di suo, cioè la direzione della faccia e il punto in cui le arriva l'ombra: sono i pezzi di `INSIDE`.
 */
const PASSED = 'centroid varying vec3 vPaint; centroid varying vec4 vFinish; centroid varying float vShade;'

const INSIDE = ['normal_pars_vertex', 'shadowmap_pars_vertex', 'normal_pars_fragment', 'shadowmap_pars_fragment'] as const
const inside = (shader: string): string => INSIDE.reduce((text, name) => text.replace(`#include <${name}>`, ShaderChunk[name].replace(/\bvarying /g, 'centroid varying ')), shader)

const HEAD = /* glsl */ `
attribute vec4 aData;
uniform sampler2D uColors; uniform sampler2D uFinish;
${PASSED}
${TURNED}`

/** Il disegno sta sopra il colore: un'etichetta lo copre, un viso solo dove ci sono occhi e bocca. Fuori dall'`if` la sfumatura è giusta. */
const DRAWN = 'vec4 drawn = texture(uLabels, vLabel); if (vFinish.a > 0.5) diffuseColor.rgb = diffuseColor.rgb * (1.0 - drawn.a) + drawn.rgb;'

/** Quanto si vede un vetro. */
const GLASS = 0.22

/** Una sagoma sta un filo più avanti di ciò che ha sullo stesso piano. */
const AHEAD = { transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }

/** I materiali di una qualità. */
export class Wardrobe {
  private readonly made: Material[] = []
  constructor(private readonly level: Level, private readonly palette: Colors) {}

  opaque(recipe: Recipe, labels: Texture | null = null): Material { return this.lit(recipe, false, labels) }
  glass(recipe: Recipe): Material { return this.lit(recipe, true, null) }

  /** Ciò che è scritto su una faccia: dove non c'è niente si vede quella. */
  written(recipe: Recipe): Material { return this.dress(this.level.shiny ? new MeshStandardMaterial({ transparent: true }) : new MeshLambertMaterial({ transparent: true }), recipe, recipe.name) }

  /** Una sagoma: la stessa forma disegnata due volte, prima solo quanto è lontana e poi il colore. Così le sue parti interne non si vedono (6.3). */
  ghost(recipe: Recipe): { readonly depth: Material; readonly color: Material } {
    return { depth: this.dress(new MeshLambertMaterial({ ...AHEAD, colorWrite: false }), recipe, recipe.name), color: this.dress(new MeshLambertMaterial({ ...AHEAD, depthWrite: false }), recipe, recipe.name) }
  }
  /** Solo dove ha davanti qualcos'altro, e ogni punto una volta sola: per quante facce abbia, è una macchia uguale dappertutto. */
  behind(recipe: Recipe): Material {
    return this.dress(new MeshLambertMaterial({ ...AHEAD, depthWrite: false, depthFunc: GreaterDepth, stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc, stencilZPass: ReplaceStencilOp }), recipe, recipe.name)
  }

  /** Per la mappa delle ombre: conta solo dove stanno i punti. */
  shadow(recipe: Recipe): Material {
    const material = new MeshDepthMaterial()
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, recipe.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 aData;\n${TURNED}\n${recipe.head}`)
        .replace('#include <begin_vertex>', `vec3 transformed = position;\n${recipe.start}\n${recipe.place}`)
    }
    material.customProgramCacheKey = () => `shadow ${recipe.name}`
    this.made.push(material)
    return material
  }

  private lit(recipe: Recipe, glass: boolean, labels: Texture | null): Material {
    // il vetro resta lucido anche in Bassa: senza il riflesso del sole non si vede che c'è
    const shiny = this.level.shiny || glass
    const how = glass ? { transparent: true, opacity: GLASS, depthWrite: false, side: DoubleSide, forceSinglePass: true } : {}
    return this.dress(shiny ? new MeshStandardMaterial(how) : new MeshLambertMaterial(how), recipe, `${recipe.name} ${glass} ${!!labels && !!recipe.label}`, labels)
  }

  /** Insegna la ricetta a un materiale di three.js. Due materiali con lo stesso `key` usano lo stesso shader. */
  private dress(material: Material, recipe: Recipe, key: string, labels: Texture | null = null): Material {
    const written = !!labels && !!recipe.label, passes = recipe.passes ?? ''
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, recipe.uniforms, { uColors: { value: this.palette.colors }, uFinish: { value: this.palette.finish }, ...(written ? { uLabels: { value: labels } } : {}) })
      shader.vertexShader = inside(shader.vertexShader)
        .replace('#include <common>', `#include <common>\n${HEAD}\n${passes}\n${written ? 'varying vec3 vLabel;' : ''}\n${recipe.head}`)
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal;
          ${recipe.start}
          ${recipe.normal}
          ivec2 paint = ivec2(${recipe.column ?? 'int(aData.x + 0.5)'}, int(row + 0.5));
          vPaint = texelFetch(uColors, paint, 0).rgb; vFinish = texelFetch(uFinish, paint, 0); vShade = aData.z / 255.0;
          ${recipe.after ?? ''}
          ${written ? `vLabel = ${recipe.label};` : ''}`)
        .replace('#include <begin_vertex>', `vec3 transformed = position;\n${recipe.place}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          ${recipe.ahead ? `float closer = mvPosition.z + (${recipe.ahead}); gl_Position.z = (projectionMatrix[2][2] * closer + projectionMatrix[3][2]) / -closer * gl_Position.w;` : ''}`)
      shader.fragmentShader = inside(shader.fragmentShader)
        .replace('#include <common>', `#include <common>
          ${PASSED} ${passes}
          ${recipe.helpers ?? ''}
          ${written ? 'varying vec3 vLabel; uniform mediump sampler2DArray uLabels;' : ''}`)
        .replace('#include <color_fragment>', `diffuseColor.rgb = vPaint;
          ${recipe.drawn ?? (written ? DRAWN : '')}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.r;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.g;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vFinish.b;')
        // l'ombra cotta spegne la luce del cielo, e un po' anche quella del sole: negli angoli ne arriva di meno
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vShade; reflectedLight.indirectSpecular *= vShade;
          reflectedLight.directDiffuse *= mix(1.0, vShade, 0.45);`)
        .replace('#include <opaque_fragment>', `if (vShade < 0.0) outgoingLight = vPaint;\n${recipe.last ?? ''}\n#include <opaque_fragment>`)
    }
    material.customProgramCacheKey = () => key
    this.made.push(material)
    return material
  }

  dispose(): void { for (const material of this.made) material.dispose() }
}
