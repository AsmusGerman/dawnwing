import type { Component } from 'dawnwing'
import { defineRoutes } from 'dawnwing/router'

export const routes = defineRoutes(
  {
    home: '/',
    plane: '/paper-plane',
    pool: '/tide-pool',
    shift: '/night-shift',
  },
  // The arcade can be a part of a larger site.
  { base: import.meta.env.BASE_URL },
)

export interface Game {
  name: string
  /** What you do in it, in one sentence. */
  about: string
  library: string
  /** The game and its library arrive when someone opens it, and not before. */
  load: () => Promise<{ default: Component<{}> }>
}

export const plane: Game = {
  name: 'Paper Plane',
  about: 'Keep it in the air, and thread it through the city.',
  library: 'Phaser',
  load: () => import('./plane/PlaneGame'),
}

export const pool: Game = {
  name: 'Tide Pool',
  about: 'Swap neighbors to line up three, and let the tide bring more.',
  library: 'PixiJS',
  load: () => import('./pool/PoolGame'),
}

export const shift: Game = {
  name: 'Night Shift',
  about: 'The robots in the bike factory woke up. Switch them off.',
  library: 'three.js',
  load: () => import('./shift/ShiftGame'),
}
