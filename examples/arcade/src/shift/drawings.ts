import type { ItemKind, RobotKind, WallKind } from './level.model'

/** Everything is drawn here, on squares of 64 by 64, with nothing but rectangles. */
type Rectangle = [color: string, x: number, y: number, width: number, height: number]

export function drawPixels(rectangles: Rectangle[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const pen = canvas.getContext('2d')!
  for (const [color, x, y, width, height] of rectangles) {
    pen.fillStyle = color
    pen.fillRect(x, y, width, height)
  }
  return canvas
}

const repeat = (count: number, draw: (index: number) => Rectangle[]) => Array.from({ length: count }, (_, i) => draw(i)).flat()

const bricks: Rectangle[] = [
  ['#5a2f3e', 0, 0, 64, 64],
  ...repeat(8, (row) =>
    repeat(5, (i) => {
      const x = i * 16 - (row % 2) * 8
      const color = ['#a4523f', '#96493b', '#b15c45', '#9c4d3f'][(row * 3 + i * 5) % 4]!
      return [
        [color, x + 1, row * 8 + 1, 14, 6],
        ['#c26d52', x + 1, row * 8 + 1, 14, 1],
      ]
    }),
  ),
]

const metal: Rectangle[] = [
  ['#56628a', 0, 0, 64, 64],
  ['#6b79a5', 1, 1, 30, 62],
  ['#6b79a5', 33, 1, 30, 62],
  ['#8391bd', 1, 1, 30, 2],
  ['#8391bd', 33, 1, 30, 2],
  ['#ffb347', 0, 40, 64, 8],
  ...repeat(8, (i): Rectangle[] => [['#2e2440', i * 8, 40, 4, 8]]),
  ...repeat(4, (i): Rectangle[] => [
    ['#414b70', i * 16 + (i % 2) * 11 + 3, 6, 2, 2],
    ['#414b70', i * 16 + (i % 2) * 11 + 3, 57, 2, 2],
  ]),
]

const tools: Rectangle[] = [
  ...bricks,
  ['#3f2b22', 4, 8, 56, 40],
  ['#c98b52', 6, 10, 52, 36],
  ...repeat(24, (i): Rectangle[] => [['#a06a3a', 10 + (i % 8) * 6, 14 + Math.floor(i / 8) * 12, 1, 1]]),
  // A wrench, a hammer, a saw and a screwdriver.
  ['#dfe6f2', 12, 16, 3, 22],
  ['#dfe6f2', 10, 14, 7, 3],
  ['#dfe6f2', 10, 37, 7, 4],
  ['#7a3b2c', 24, 20, 3, 22],
  ['#8b96b3', 20, 15, 11, 6],
  ['#dfe6f2', 36, 24, 14, 5],
  ['#e0503c', 48, 21, 6, 10],
  ['#f7c548', 38, 33, 7, 4],
  ['#dfe6f2', 45, 34, 9, 2],
]

const wheel = (x: number, y: number): Rectangle[] => [
  ['#1d1a2b', x + 6, y, 14, 26],
  ['#1d1a2b', x, y + 6, 26, 14],
  ['#1d1a2b', x + 3, y + 3, 20, 20],
  ['#7fb7c9', x + 7, y + 5, 12, 16],
  ['#7fb7c9', x + 5, y + 7, 16, 12],
  ['#3c5a6e', x + 12, y + 5, 2, 16],
  ['#3c5a6e', x + 5, y + 12, 16, 2],
  ['#f2f6fb', x + 11, y + 11, 4, 4],
]

const wheels: Rectangle[] = [
  ['#2f5d62', 0, 0, 64, 64],
  ['#376c71', 0, 0, 64, 30],
  ['#376c71', 0, 33, 64, 29],
  ...wheel(4, 4),
  ...wheel(34, 4),
  ...wheel(4, 35),
  ...wheel(34, 35),
  ['#d8a657', 0, 30, 64, 3],
  ['#d8a657', 0, 61, 64, 3],
]

const lift: Rectangle[] = [
  ['#3b4468', 0, 0, 64, 64],
  ['#8fe3b0', 8, 12, 48, 52],
  ['#cfd8ea', 10, 14, 21, 50],
  ['#cfd8ea', 33, 14, 21, 50],
  ['#aab6d0', 27, 14, 4, 50],
  ['#aab6d0', 50, 14, 4, 50],
  ['#123024', 18, 2, 28, 8],
  ['#63f0a0', 30, 3, 4, 2],
  ['#63f0a0', 27, 5, 10, 2],
  ['#63f0a0', 24, 7, 16, 1],
]

const door = (color: string, light: string, dark: string, lamp: string): Rectangle[] => [
  [dark, 0, 0, 64, 64],
  [color, 3, 2, 58, 62],
  [light, 3, 2, 58, 2],
  [dark, 8, 10, 48, 18],
  ['#1d1a2b', 10, 12, 44, 14],
  ['#46567e', 12, 14, 18, 3],
  [dark, 8, 36, 48, 3],
  [dark, 8, 44, 48, 3],
  [dark, 8, 52, 48, 3],
  [lamp, 54, 30, 5, 5],
]

const floor: Rectangle[] = [
  ['#4a4560', 0, 0, 64, 64],
  ['#545070', 1, 1, 31, 31],
  ['#504b69', 33, 1, 30, 31],
  ['#504b69', 1, 33, 31, 30],
  ['#565172', 33, 33, 30, 30],
  ['#3d3850', 12, 20, 9, 2],
  ['#3d3850', 44, 47, 6, 3],
]

const ceiling: Rectangle[] = [
  ['#29233a', 0, 0, 64, 64],
  ['#302942', 1, 1, 62, 62],
  ['#221c31', 30, 0, 4, 64],
]

export const WALLS: Record<WallKind, Rectangle[]> = { '#': bricks, '=': metal, T: tools, W: wheels, X: lift }
export const FLOOR = floor
export const CEILING = ceiling
export const DOOR = door('#4f8f8b', '#7cc4bd', '#2c5654', '#63f0a0')
export const LOCKED_DOOR = door('#d9962f', '#ffd166', '#8a5616', '#ff5b5b')

export const LAMP: Rectangle[] = [
  ['#1d1a2b', 31, 0, 2, 8],
  ['#e8b04a', 24, 8, 16, 3],
  ['#ffe9a8', 26, 11, 12, 4],
  ['#fff8dc', 28, 13, 8, 3],
]

export const TIRES: Rectangle[] = repeat(4, (i) => [
  ['#17141f', 10, 20 + i * 11, 44, 11],
  ['#34303f', 10, 21 + i * 11, 44, 3],
  ['#17141f', 16 + (i % 2) * 5, 21 + i * 11, 2, 8],
  ['#17141f', 40 - (i % 2) * 5, 21 + i * 11, 2, 8],
])

export const ITEMS: Record<ItemKind, Rectangle[]> = {
  key: [
    ['#8a5616', 17, 41, 32, 12],
    ['#ffd166', 18, 42, 12, 10],
    ['#8a5616', 22, 45, 4, 4],
    ['#ffd166', 30, 45, 18, 4],
    ['#ffd166', 38, 49, 3, 4],
    ['#ffd166', 44, 49, 3, 4],
    ['#fff0c2', 19, 43, 10, 1],
  ],
  battery: [
    ['#0b5c53', 22, 38, 20, 24],
    ['#12b5a6', 23, 39, 18, 22],
    ['#8b96b3', 26, 34, 4, 4],
    ['#8b96b3', 34, 34, 4, 4],
    ['#eafff8', 31, 43, 4, 6],
    ['#eafff8', 27, 48, 10, 3],
    ['#eafff8', 29, 50, 4, 7],
  ],
  coffee: [
    ['#fff8ec', 23, 42, 16, 18],
    ['#d8cbb6', 35, 42, 4, 18],
    ['#5b3423', 25, 42, 12, 3],
    ['#fff8ec', 39, 46, 5, 3],
    ['#fff8ec', 42, 46, 3, 9],
    ['#fff8ec', 39, 53, 5, 3],
    ['#e0503c', 23, 50, 16, 4],
    ['#c9c2d8', 27, 34, 2, 5],
    ['#c9c2d8', 33, 32, 2, 6],
  ],
}

export const SPARK: Rectangle[] = [
  ['#ff8a3c', 26, 30, 12, 4],
  ['#ff8a3c', 30, 26, 4, 12],
  ['#fff3b0', 29, 29, 6, 6],
]

export type Look = 'calm' | 'step' | 'aiming' | 'stunned' | 'off'

/** The same robot in each of its states. */
export function drawRobot(kind: RobotKind, look: Look): HTMLCanvasElement {
  if (look === 'off') return drawPixels(WRECKS[kind])
  return drawPixels(ROBOTS[kind](EYES[look], look === 'step' ? 2 : 0, look))
}

const EYES: Record<Exclude<Look, 'off'>, string> = { calm: '#ff5b5b', step: '#ff5b5b', aiming: '#fff3b0', stunned: '#6cf0e4' }

const ROBOTS: Record<RobotKind, (eyes: string, step: number, look: Look) => Rectangle[]> = {
  sweeper: (eyes, step) => [
    ['#e8b04a', 12, 54, 40, 4],
    ['#8a5616', 12, 58, 40, 4],
    ...repeat(7, (i): Rectangle[] => [['#e8b04a', 13 + i * 6 - step, 58, 2, 6]]),
    ['#2f7f86', 16, 38, 32, 16],
    ['#46a8ac', 16, 38, 32, 4],
    ['#205a60', 42, 38, 6, 16],
    ['#cfd8ea', 22, 24 + step / 2, 20, 14],
    ['#8b96b3', 38, 24 + step / 2, 4, 14],
    ['#1d1a2b', 24, 28 + step / 2, 16, 6],
    [eyes, 26, 29 + step / 2, 4, 4],
    [eyes, 34, 29 + step / 2, 4, 4],
    ['#8b96b3', 31, 18, 2, 6],
    [eyes, 30, 15, 4, 3],
  ],
  welder: (eyes, step, look) => [
    ['#6b7694', 20, 50, 8, 14 - step],
    ['#6b7694', 36, 50 + step, 8, 14 - step],
    ['#d95b43', 16, 26, 32, 25],
    ['#ee7b5f', 16, 26, 32, 3],
    ['#a93d2a', 41, 26, 7, 25],
    ['#ffd166', 21, 34, 12, 8],
    ['#a93d2a', 23, 37, 8, 2],
    ['#9aa7bd', 19, 8, 26, 16],
    ['#c4cfe2', 19, 8, 26, 2],
    ['#6b7694', 40, 8, 5, 16],
    ['#1d1a2b', 22, 12, 20, 8],
    [eyes, 25, 14, 5, 4],
    [eyes, 34, 14, 5, 4],
    ['#6b7694', 8, 28 + step, 7, 18],
    ['#6b7694', 49, 28 - step, 7, 18],
    ['#cfd8ea', 7, 45 + step, 9, 6],
    // The torch, which glows before it throws a spark.
    ['#454d66', 49, 44 - step, 8, 11],
    ...(look === 'aiming' ? ([['#ff8a3c', 45, 50, 16, 8], ['#fff3b0', 49, 51, 8, 6]] as Rectangle[]) : []),
    ['#9aa7bd', 31, 2, 2, 6],
    [eyes, 30, 0, 4, 3],
  ],
  press: (eyes, step, look) => [
    ['#2e2440', 8, 56, 48, 8],
    ...repeat(6, (i): Rectangle[] => [['#6b5a8c', 10 + i * 8 - step, 58, 4, 4]]),
    ['#7a5bb0', 6, 20, 52, 36],
    ['#9b7bd1', 6, 20, 52, 3],
    ['#573f85', 48, 20, 10, 36],
    ['#ffd166', 6, 46, 52, 5],
    ...repeat(7, (i): Rectangle[] => [['#2e2440', 6 + i * 8, 46, 4, 5]]),
    ['#c4cfe2', 16, 4, 32, 18],
    ['#8b96b3', 42, 4, 6, 18],
    ['#1d1a2b', 19, 8, 26, 9],
    [eyes, 22, 10, 6, 5],
    [eyes, 36, 10, 6, 5],
    ['#c4cfe2', 0, 24 + step, 7, 24],
    ['#c4cfe2', 57, 24 - step, 7, 24],
    ['#1d1a2b', 18, 28, 26, 12],
    ...(look === 'aiming' ? ([['#ff8a3c', 20, 30, 22, 8], ['#fff3b0', 25, 32, 12, 4]] as Rectangle[]) : [['#454d66', 20, 33, 22, 2] as Rectangle]),
  ],
}

/** Switched off, they sit down and close their eyes. */
const WRECKS: Record<RobotKind, Rectangle[]> = {
  sweeper: [
    ['#8a5616', 12, 60, 40, 4],
    ['#28696f', 16, 50, 32, 11],
    ['#8b96b3', 20, 42, 20, 10],
    ['#1d1a2b', 22, 46, 14, 2],
  ],
  welder: [
    ['#525c78', 10, 58, 18, 6],
    ['#525c78', 36, 58, 18, 6],
    ['#a93d2a', 17, 42, 30, 19],
    ['#7f8aa3', 20, 32, 24, 13],
    ['#1d1a2b', 23, 38, 18, 2],
    ['#525c78', 10, 46, 7, 14],
    ['#525c78', 47, 46, 7, 14],
  ],
  press: [
    ['#2e2440', 6, 58, 52, 6],
    ['#573f85', 6, 34, 52, 25],
    ['#8a6d2a', 6, 50, 52, 5],
    ['#8b96b3', 15, 22, 32, 15],
    ['#1d1a2b', 19, 29, 24, 2],
    ['#8b96b3', 0, 42, 7, 20],
    ['#8b96b3', 57, 42, 7, 20],
  ],
}

/** The remote in your hand. */
export const REMOTE: Rectangle[] = [
  ['#c98b6b', 18, 44, 30, 20],
  ['#a86d50', 18, 58, 30, 6],
  ['#0b5c53', 23, 20, 20, 44],
  ['#12b5a6', 24, 21, 17, 43],
  ['#5fe0d2', 24, 21, 3, 43],
  ['#1d1a2b', 27, 26, 11, 8],
  ['#63f0a0', 28, 28, 6, 3],
  ['#e0503c', 29, 38, 7, 6],
  ['#ffd166', 28, 48, 4, 4],
  ['#eafff8', 34, 48, 4, 4],
  ['#8b96b3', 31, 8, 3, 12],
  ['#ff5b5b', 30, 5, 5, 4],
  ['#dca184', 16, 46, 10, 6],
  ['#dca184', 16, 54, 10, 6],
]
