import type Phaser from 'phaser'
import { GROUND, SKY, TOWER, type Tower } from './plane.model'

/** Everything looks cut out of colored paper: flat colors, and one darker side for each fold. */

const PAPERS = [
  { front: 0xff8a5c, side: 0xd9633a, window: 0xffd9a8 },
  { front: 0xf7c548, side: 0xd19a22, window: 0xfff0c2 },
  { front: 0xe8628a, side: 0xba3f66, window: 0xffc9da },
  { front: 0x6c7fd8, side: 0x4a5bb0, window: 0xcfd7ff },
]

export function makeTextures(scene: Phaser.Scene): void {
  const pen = scene.make.graphics({}, false)

  // The plane, seen from the side, twice as large as it is shown.
  pen.fillStyle(0xc4d6e2).fillTriangle(4, 26, 58, 34, 40, 58)
  pen.fillStyle(0xffffff).fillTriangle(0, 8, 92, 34, 26, 40)
  pen.fillStyle(0xe4eef4).fillTriangle(26, 40, 92, 34, 40, 58)
  pen.generateTexture('plane', 96, 64).clear()

  // Clouds far away, and roofs that are closer. Both repeat without a seam.
  pen.fillStyle(0xffffff, 0.75)
  for (const [x, y, size] of [[70, 90, 1], [330, 40, 0.7], [560, 130, 1.25]] as const) {
    pen.fillRoundedRect(x, y, 130 * size, 34 * size, 17 * size)
    pen.fillRoundedRect(x + 28 * size, y - 20 * size, 66 * size, 40 * size, 20 * size)
  }
  pen.generateTexture('clouds', 760, 200).clear()

  const roofs = [90, 140, 70, 165, 110, 60, 130, 95]
  pen.fillStyle(0x7fc3e6)
  roofs.forEach((height, index) => pen.fillRect(index * 64, 180 - height, 64, height))
  pen.fillStyle(0x92cfee)
  roofs.forEach((height, index) => pen.fillRect(index * 64 + 40, 180 - height, 24, height))
  pen.generateTexture('roofs', 512, 180)
  pen.destroy()
}

export function drawSky(scene: Phaser.Scene): [Phaser.GameObjects.TileSprite, Phaser.GameObjects.TileSprite] {
  const width = scene.scale.width
  scene.add.circle(110, 120, 46, 0xfff3b8)
  return [
    scene.add.tileSprite(0, 60, width, 200, 'clouds').setOrigin(0),
    scene.add.tileSprite(0, SKY - GROUND - 180, width, 180, 'roofs').setOrigin(0),
  ]
}

export function drawPlane(scene: Phaser.Scene): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, 'plane').setScale(0.65).setDepth(1)
}

/** Two towers with an opening between them. The color belongs to the place, so it does not flicker. */
export function drawTower(pen: Phaser.GameObjects.Graphics, { x, gap, opening }: Tower, left: number): void {
  const paper = PAPERS[Math.floor(x / 245) % PAPERS.length]!
  const top = gap - opening / 2
  const bottom = gap + opening / 2
  const ground = SKY - GROUND
  for (const [from, to] of [[0, top], [bottom, ground]] as const) {
    pen.fillStyle(paper.front).fillRect(left, from, TOWER, to - from)
    pen.fillStyle(paper.side).fillRect(left + TOWER - 18, from, 18, to - from)
    pen.fillStyle(paper.window)
    const first = from === 0 ? to - 34 : from + 22
    const step = from === 0 ? -30 : 30
    for (let y = first; from === 0 ? y > -12 : y < to - 14; y += step) {
      pen.fillRect(left + 11, y, 12, 14)
      pen.fillRect(left + 33, y, 12, 14)
    }
  }
  // The edge around the opening is what you have to see.
  pen.fillStyle(paper.side)
  pen.fillRect(left - 5, top - 12, TOWER + 10, 12)
  pen.fillRect(left - 5, bottom, TOWER + 10, 12)
}
