import { component, inject, onCleanup } from 'dawnwing'
import * as THREE from 'three'
import { DOOR, drawPixels, drawRobot, ITEMS, LOCKED_DOOR, SPARK, type Look } from './drawings'
import { createSprite, StageContext, toTexture } from './stage'
import type { Door, Item, Robot, Spark } from './world.model'

/**
 * What stands on the floor. These components have no tags: three.js draws them, and Dawnwing takes
 * them away when they leave their list.
 */

export const RobotFigure = component<{ robot: Robot }>(({ robot }) => {
  const stage = inject(StageContext)
  const me = robot.get()
  const looks = {} as Record<Look, THREE.Texture>
  for (const look of ['calm', 'step', 'aiming', 'stunned', 'off'] as const) looks[look] = toTexture(drawRobot(me.kind, look))
  const sprite = createSprite(looks.calm, me.x, me.y, 1, me.kind === 'press' ? 0.98 : 0.8)
  stage.scene.add(sprite)

  let walked = 0
  const stop = stage.onTick(() => {
    walked += Math.hypot(me.x - sprite.position.x, me.y - sprite.position.z)
    sprite.position.set(me.x, 0, me.y)
    const isStep = walked % 0.5 > 0.25
    sprite.material.map = looks[me.state === 'asleep' || me.state === 'awake' ? (isStep ? 'step' : 'calm') : me.state]
    // In the dark, their eyes and paint still catch some light.
    sprite.material.color.setScalar(0.45 + 0.55 * stage.lightAt(Math.round(me.x * 4) / 4, Math.round(me.y * 4) / 4))
  })
  onCleanup(() => {
    stop()
    sprite.removeFromParent()
    sprite.material.dispose()
    for (const texture of Object.values(looks)) texture.dispose()
  })
  return null
})

export const ItemFigure = component<{ item: Item }>(({ item }) => {
  const { kind, x, y } = item.get()
  addSprite(toTexture(drawPixels(ITEMS[kind])), { x, y }, 0.7)
  return null
})

export const SparkFigure = component<{ spark: Spark }>(({ spark }) => {
  const me = spark.get()
  const sprite = addSprite(toTexture(drawPixels(SPARK)), me, 0.8)
  const stop = inject(StageContext).onTick(() => sprite.position.set(me.x, 0.1, me.y))
  onCleanup(stop)
  return null
})

function addSprite(texture: THREE.Texture, { x, y }: { x: number; y: number }, size: number): THREE.Sprite {
  const { scene } = inject(StageContext)
  const sprite = createSprite(texture, x, y, 1, size)
  scene.add(sprite)
  onCleanup(() => {
    sprite.removeFromParent()
    sprite.material.dispose()
    texture.dispose()
  })
  return sprite
}

/** It slides into the wall next to it. */
export const DoorFigure = component<{ door: Door; isAcross: boolean }>(({ door, isAcross }) => {
  const stage = inject(StageContext)
  const me = door.get()
  const texture = toTexture(drawPixels(me.isLocked ? LOCKED_DOOR : DOOR))
  const material = new THREE.MeshBasicMaterial({ map: texture })
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1), material)
  panel.rotation.y = isAcross.get() ? 0 : Math.PI / 2
  stage.scene.add(panel)

  const stop = stage.onTick((_, eye) => {
    const slide = me.open * 0.96
    panel.position.set(me.x + 0.5 + (isAcross.get() ? slide : 0), 0.5, me.y + 0.5 + (isAcross.get() ? 0 : slide))
    // As bright as the side that you see.
    const side = isAcross.get() ? { x: 0, y: Math.sign(eye.y - me.y - 0.5) } : { x: Math.sign(eye.x - me.x - 0.5), y: 0 }
    material.color.setScalar(0.3 + 0.7 * stage.lightAt(me.x + 0.5 + side.x * 0.6, me.y + 0.5 + side.y * 0.6))
  })
  onCleanup(() => {
    stop()
    panel.removeFromParent()
    panel.geometry.dispose()
    material.dispose()
    texture.dispose()
  })
  return null
})
