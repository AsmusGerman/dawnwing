import * as THREE from 'three'
import { createContext, onCleanup } from 'dawnwing'
import { CEILING, drawPixels, FLOOR, LAMP, TIRES, WALLS } from './drawings'
import type { Level, WallKind } from './level.model'
import { canSee, type World } from './world.model'

/** The picture has this many rows, like the games of the time. The browser makes it larger. */
const ROWS = 240
const DARK = 0x120d1f

export interface Stage {
  canvas: HTMLCanvasElement
  scene: THREE.Scene
  /** How bright it is somewhere, from 0 to 1. */
  lightAt(x: number, y: number): number
  onTick(tick: Tick): () => void
  draw(player: { x: number; y: number; angle: number }, seconds: number): void
}

type Tick = (seconds: number, eye: { x: number; y: number }) => void

export const StageContext = createContext<Stage>('Stage')

/** One floor of the factory: its walls, its light and the camera. Robots and things add themselves. */
export function createStage(world: World): Stage {
  const { level } = world
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false })
  renderer.setClearColor(DARK)
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(DARK, 3, 15)
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 40)
  camera.rotation.order = 'YXZ'

  const lightAt = createLight(world)
  const textures: THREE.Texture[] = []
  const paint = (canvas: HTMLCanvasElement) => {
    const texture = toTexture(canvas)
    textures.push(texture)
    return texture
  }
  buildRooms(level, lightAt, (faces, drawing) => {
    scene.add(new THREE.Mesh(faces, new THREE.MeshBasicMaterial({ map: paint(drawing), vertexColors: true })))
  })
  for (const { x, y } of level.lamps) scene.add(createSprite(paint(drawPixels(LAMP)), x, y))
  for (const { x, y } of level.tires) scene.add(createSprite(paint(drawPixels(TIRES)), x, y, lightAt(x, y)))

  const observer = new ResizeObserver(() => {
    const ratio = canvas.clientWidth / Math.max(canvas.clientHeight, 1)
    if (!ratio) return
    renderer.setSize(Math.round(ROWS * ratio), ROWS, false)
    camera.aspect = ratio
    // On a narrow screen, look less far to the sides instead of bending everything.
    camera.fov = ratio < 1 ? 74 : 58
    camera.updateProjectionMatrix()
    // Another size empties the canvas, also while the game waits.
    renderer.render(scene, camera)
  })
  observer.observe(canvas)

  const ticks = new Set<Tick>()
  onCleanup(() => {
    observer.disconnect()
    scene.traverse((part) => {
      if (part instanceof THREE.Mesh) {
        part.geometry.dispose()
        part.material.dispose()
      }
    })
    for (const texture of textures) texture.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  })

  return {
    canvas,
    scene,
    lightAt,
    onTick(tick) {
      ticks.add(tick)
      return () => ticks.delete(tick)
    },
    draw({ x, y, angle }, seconds) {
      camera.position.set(x, 0.5, y)
      camera.rotation.y = -angle - Math.PI / 2
      for (const tick of ticks) tick(seconds, { x, y })
      renderer.render(scene, camera)
    },
  }
}

export function toTexture(canvas: HTMLCanvasElement): THREE.Texture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestMipmapLinearFilter
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** A flat picture that always faces you. */
export function createSprite(map: THREE.Texture, x: number, y: number, light = 1, size = 1): THREE.Sprite {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: 0.5 }))
  sprite.material.color.setScalar(light)
  sprite.center.set(0.5, 0)
  sprite.scale.setScalar(size)
  sprite.position.set(x, 0, y)
  return sprite
}

/** Lamps light what they can see. It never changes, so it is worked out once. */
function createLight(world: World): Stage['lightAt'] {
  const known = new Map<string, number>()
  return (x, y) => {
    const key = `${x.toFixed(2)} ${y.toFixed(2)}`
    let light = known.get(key)
    if (light === undefined) {
      light = 0.2
      for (const lamp of world.level.lamps) {
        const distance = Math.hypot(lamp.x - x, lamp.y - y)
        if (distance < 6 && canSee(world, lamp, { x, y })) light += 1.1 * (1 - distance / 6) ** 1.6
      }
      known.set(key, (light = Math.min(light, 1)))
    }
    return light
  }
}

/** All faces that can be seen, with one mesh for each picture. */
function buildRooms(
  level: Level,
  lightAt: Stage['lightAt'],
  add: (faces: THREE.BufferGeometry, drawing: HTMLCanvasElement) => void,
): void {
  const walls = new Map<WallKind, Faces>()
  const floor = new Faces()
  const ceiling = new Faces()

  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      if (level.wallAt(x, y)) continue
      // The light of a corner is measured a little inside of the square, where the lamps can see it.
      const near = (cornerX: number, cornerY: number) =>
        lightAt(x + 0.5 + (cornerX - x - 0.5) * 0.96, y + 0.5 + (cornerY - y - 0.5) * 0.96)
      const [a, b, c, d] = [near(x, y), near(x + 1, y), near(x + 1, y + 1), near(x, y + 1)]
      floor.add([[x, 0, y + 1], [x + 1, 0, y + 1], [x + 1, 0, y], [x, 0, y]], [d, c, b, a])
      ceiling.add([[x, 1, y], [x + 1, 1, y], [x + 1, 1, y + 1], [x, 1, y + 1]], [a, b, c, d])

      const addWall = (kind: WallKind | undefined, [fromX, fromY, from]: Corner, [toX, toY, to]: Corner, shade: number) => {
        if (!kind) return
        let faces = walls.get(kind)
        if (!faces) walls.set(kind, (faces = new Faces()))
        faces.add(
          [[fromX, 0, fromY], [toX, 0, toY], [toX, 1, toY], [fromX, 1, fromY]],
          [from * shade, to * shade, to * shade, from * shade],
        )
      }
      // Two of the four directions are darker, which makes corners easy to see.
      addWall(level.wallAt(x, y - 1), [x, y, a], [x + 1, y, b], 1)
      addWall(level.wallAt(x, y + 1), [x + 1, y + 1, c], [x, y + 1, d], 1)
      addWall(level.wallAt(x + 1, y), [x + 1, y, b], [x + 1, y + 1, c], 0.72)
      addWall(level.wallAt(x - 1, y), [x, y + 1, d], [x, y, a], 0.72)
    }
  }
  add(floor.build(), drawPixels(FLOOR))
  add(ceiling.build(), drawPixels(CEILING))
  for (const [kind, faces] of walls) add(faces.build(), drawPixels(WALLS[kind]))
}

type Corner = [x: number, y: number, light: number]

/** Collects squares, given as bottom left, bottom right, top right and top left. */
class Faces {
  readonly #positions: number[] = []
  readonly #colors: number[] = []
  readonly #places: number[] = []

  add(corners: [number, number, number][], lights: number[]): void {
    const places = [0, 0, 1, 0, 1, 1, 0, 1]
    for (const corner of [0, 1, 2, 0, 2, 3]) {
      this.#positions.push(...corners[corner]!)
      // Shadows are a little blue, and light is a little yellow.
      const light = lights[corner]!
      this.#colors.push(light, light * (0.86 + light * 0.12), light * 0.8 + 0.06)
      this.#places.push(places[corner * 2]!, places[corner * 2 + 1]!)
    }
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.#positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.#colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.#places, 2))
    return geometry
  }
}
