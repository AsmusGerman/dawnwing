export interface Note {
  title: string
  text: string
  file: string
  /** The line that the note is about has this in it. */
  line: string
}

export interface Example {
  /** The folder in `examples`, and the address. */
  name: string
  title: string
  about: string
  /** Where to begin reading. */
  notes: Note[]
}

export const examples: Example[] = [
  {
    name: 'annual-report',
    title: 'Annual report',
    about: 'A spreadsheet with formulas, next to a report. Change a cell, and the charts and the sentences follow.',
    notes: [
      {
        title: 'A cell is a few signals',
        text: 'What you type is a signal. The formula and the value are computed from it, so only cells that depend on yours are calculated again.',
        file: 'workbook/workbook.store.ts',
        line: 'const self: Cell',
      },
      {
        title: 'Circles do not stop the page',
        text: 'If two cells need each other, both say so. They are found before anything is calculated.',
        file: 'workbook/workbook.store.ts',
        line: 'function findCircles',
      },
      {
        title: 'Even the sentences are computed',
        text: 'The report chooses its words from the numbers in the sheet.',
        file: 'report/Report.tsx',
        line: 'function describeLosses',
      },
    ],
  },
  {
    name: 'earthquakes',
    title: 'Earthquakes',
    about: 'A live map of the latest earthquakes, from the U.S. Geological Survey. It checks for new ones every minute.',
    notes: [
      {
        title: 'One source for all of the loading',
        text: 'Choose another period, and the request before it is cancelled. The old data stays until the new data is there.',
        file: 'quakes/quakes.store.ts',
        line: 'const answer = resource(',
      },
      {
        title: 'A circle on the map is a component',
        text: 'It has no tags. Leaflet draws it, and it comes and goes with its earthquake, like the row of a list.',
        file: 'map/QuakeMap.tsx',
        line: 'const Circle = component',
      },
      {
        title: 'The list in 50 lines',
        text: 'Sorting, search, showing more, and what to say when there is nothing.',
        file: 'side/QuakeList.tsx',
        line: 'const sorted = computed(',
      },
    ],
  },
  {
    name: 'arcade',
    title: 'Arcade',
    about: 'Three games, each drawn by another library: Phaser, PixiJS and three.js. Dawnwing does everything around them.',
    notes: [
      {
        title: 'A game loads when you open it',
        text: 'The library of a game arrives with it, and not before. Loading and errors come from the same source.',
        file: 'GamePage.tsx',
        line: 'const loaded = resource(',
      },
      {
        title: 'A robot is a component',
        text: 'three.js draws it. When it leaves the list, everything that it used is cleaned up.',
        file: 'shift/Things.tsx',
        line: 'export const RobotFigure',
      },
      {
        title: 'The rules know no screen',
        text: 'Plain functions, so the tests play thousands of moves in a moment.',
        file: 'pool/board.model.ts',
        line: 'export function swap(',
      },
    ],
  },
  {
    name: 'shop',
    title: 'Shop',
    about: 'Products, a search, a cart and a checkout. The smallest of the four, and the best one to read first.',
    notes: [
      {
        title: 'The cart is one store',
        text: 'Every part of the page that shows the cart reads the same signals. Nothing is passed around.',
        file: 'cart/cart.store.ts',
        line: 'export function createCart',
      },
      {
        title: 'A form knows its own states',
        text: 'Open, sending, sent or failed. Each one is a tag that you place where you want it. To see it fail, order as blocked@example.com.',
        file: 'checkout/CheckoutPage.tsx',
        line: '<order.sending>',
      },
      {
        title: 'Links are checked',
        text: 'A page or a parameter that does not exist is an error while you type.',
        file: 'routes.ts',
        line: 'defineRoutes(',
      },
    ],
  },
]

export const findExample = (name: string) => examples.find((example) => example.name === name)

export interface SourceFile {
  path: string
  /** Each line as HTML. */
  lines: string[]
}

/** Folders with their files, in the order that people expect: what is in no folder comes first. */
export function byFolder(files: SourceFile[]): { folder: string; files: SourceFile[] }[] {
  const folders = new Map<string, SourceFile[]>([['', []]])
  for (const file of files.toSorted((a, b) => a.path.localeCompare(b.path))) {
    const folder = file.path.slice(0, Math.max(0, file.path.lastIndexOf('/')))
    folders.set(folder, [...(folders.get(folder) ?? []), file])
  }
  return [...folders].map(([folder, files]) => ({ folder, files })).filter(({ files }) => files.length > 0)
}

/** The number of the first line with this text, from 0. */
export function findLine({ lines }: SourceFile, text: string): number {
  const plain = (html: string) =>
    html.replace(/<[^>]*>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
  return lines.findIndex((line) => plain(line).includes(text))
}
