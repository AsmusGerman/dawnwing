import { Texture } from 'pixi.js'
import type { Kind, Power } from './board.model'

/** Each piece has its own shape as well as its own color, so nobody has to tell colors apart. */
const eyes = (ink: string, y = -2, x = 12) => `
  <circle cx="${-x}" cy="${y}" r="5" fill="${ink}"/><circle cx="${x}" cy="${y}" r="5" fill="${ink}"/>
  <path d="M-7 ${y + 12}q7 7 14 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`

const PIECES: Record<Kind, string> = {
  star: `
    <path d="M0-34C6-15 13-12 33-10 18 2 16 10 20 29 4 19-4 19-20 29-16 10-18 2-33-10-13-12-6-15 0-34z" fill="#ff7a59" stroke="#ff7a59" stroke-width="13" stroke-linejoin="round"/>
    ${eyes('#54180b', 0, 10)}`,
  shell: `
    <path d="M-42 18C-42-20-24-40 0-40s42 20 42 58L16 36h-32z" fill="#ffd166"/>
    <path d="M0-27v18M-17-22l6 16M17-22l-6 16" stroke="#dd9f22" stroke-width="6" stroke-linecap="round"/>
    ${eyes('#5e3f04', 8)}`,
  urchin: `
    <path d="M0.0 -44.0 L8.0 -29.9 L22.0 -38.1 L21.9 -21.9 L38.1 -22.0 L29.9 -8.0 L44.0 -0.0 L29.9 8.0 L38.1 22.0 L21.9 21.9 L22.0 38.1 L8.0 29.9 L0.0 44.0 L-8.0 29.9 L-22.0 38.1 L-21.9 21.9 L-38.1 22.0 L-29.9 8.0 L-44.0 0.0 L-29.9 -8.0 L-38.1 -22.0 L-21.9 -21.9 L-22.0 -38.1 L-8.0 -29.9z" fill="#8f6be0" stroke="#8f6be0" stroke-width="4" stroke-linejoin="round"/>
    <circle r="28" fill="#c0a5f7"/>${eyes('#2d1662', -2, 10)}`,
  fish: `
    <path d="M22 0L46-26V26z" fill="#2f86d9"/>
    <ellipse cx="-7" rx="37" ry="28" fill="#6cb8ff"/>
    <path d="M6-26q10 26 0 52" fill="none" stroke="#2f86d9" stroke-width="7"/>
    <circle cx="-24" cy="-5" r="6" fill="#0a2d55"/><path d="M-36 10q7 5 13 0" fill="none" stroke="#0a2d55" stroke-width="4" stroke-linecap="round"/>`,
  weed: `
    <path d="M0 42C-10 24-40 26-38-2c16-2 22 6 26 14C-16-6-22-30 0-44c22 14 16 38 12 56C16 4 22-4 38-2 40 26 10 24 0 42z" fill="#59d38c" stroke="#59d38c" stroke-width="5" stroke-linejoin="round"/>
    ${eyes('#0b4326', -8, 7)}`,
  pearl: `
    <circle r="37" fill="#fff3f1"/><path d="M-30 20A37 37 0 0 0 36 8 42 42 0 0 1-30 20z" fill="#f2b8c0"/>
    <circle cx="-14" cy="-18" r="7" fill="#ffffff"/>${eyes('#6b2f3a', -2)}`,
}

/** White with a dark edge, so that it can be seen on every piece. */
const outlined = (shape: string) =>
  [`${shape} stroke="#0c3d45" stroke-width="16"`, `${shape} stroke="#fff" stroke-width="8"`]
    .map((line) => `${line} fill="none" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('')

const POWERS: Record<Power, string> = {
  row: outlined('<path d="M-36-11L-47 0l11 11M36-11L47 0 36 11"'),
  column: outlined('<path d="M-11-36L0-47l11 11M-11 36L0 47l11-11"'),
  around: outlined('<circle r="44" stroke-dasharray="26 43.1"'),
  kind: `
    <circle r="40" fill="#fffdf4"/>
    ${['#ff7a59', '#ffd166', '#59d38c', '#6cb8ff', '#c0a5f7', '#f2b8c0']
      .map((color, i) => `<circle cx="${25 * Math.cos((i * Math.PI) / 3)}" cy="${25 * Math.sin((i * Math.PI) / 3)}" r="9.5" fill="${color}"/>`)
      .join('')}
    <circle r="8" fill="#0c5059"/>`,
}

export interface Art {
  pieces: Record<Kind, Texture>
  powers: Record<Power, Texture>
}

export async function loadArt(): Promise<Art> {
  const [pieces, powers] = await Promise.all([drawAll(PIECES), drawAll(POWERS)])
  return { pieces, powers }
}

async function drawAll<Name extends string>(drawings: Record<Name, string>): Promise<Record<Name, Texture>> {
  const all = Object.entries<string>(drawings).map(async ([name, drawing]) => [name, await draw(drawing)] as const)
  return Object.fromEntries(await Promise.all(all)) as Record<Name, Texture>
}

async function draw(drawing: string): Promise<Texture> {
  const image = new Image()
  image.src = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="-52 -52 104 104">${drawing}</svg>`,
  )}`
  await image.decode()
  // A canvas instead of the image itself, because not every browser gives an SVG to the graphics card.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return Texture.from({ resource: canvas, autoGenerateMipmaps: true })
}
