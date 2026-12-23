import { Application, Container, type Ticker } from 'pixi.js'
import { createContext, onCleanup } from 'dawnwing'
import { loadArt, type Art } from './art'
import { COLUMNS, ROWS } from './board.model'

/** The board is drawn in these units, and then scaled to the screen. */
export const CELL = 100

export interface Picture {
  app: Application
  art: Art
  /** From the back to the front. */
  floor: Container
  pieces: Container
  sparks: Container
}

export const PictureContext = createContext<Picture>('Picture')

/** Sets up PixiJS, and takes it down when `signal` says that nobody needs it any more. */
export async function createPicture({ signal }: { signal: AbortSignal }): Promise<Picture> {
  const app = new Application()
  await app.init({ width: COLUMNS * CELL, height: ROWS * CELL, backgroundAlpha: 0, antialias: true, resolution: 1.5 })
  // One frame later, so that the pieces can say goodbye first.
  const destroy = () => requestAnimationFrame(() => app.destroy({ removeView: true }, { children: true, texture: true }))
  if (signal.aborted) destroy()
  else signal.addEventListener('abort', destroy)

  const layers = { floor: new Container(), pieces: new Container(), sparks: new Container() }
  app.stage.addChild(layers.floor, layers.pieces, layers.sparks)
  return { app, art: await loadArt(), ...layers }
}

/** Runs before each picture until the component goes away, with the seconds since the last one. */
export function onTick({ app }: Picture, move: (seconds: number) => void): void {
  const tick = (ticker: Ticker) => move(Math.min(ticker.deltaMS / 1000, 0.05))
  app.ticker.add(tick)
  onCleanup(() => app.ticker?.remove(tick))
}
