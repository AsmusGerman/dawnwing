/// <reference types="vite/client" />
/// <reference types="dawnwing/client" />

/** The lines of a file as HTML. See build/sources.ts. */
declare module '*?highlighted' {
  const lines: string[]
  export default lines
}

declare module 'virtual:sources/*' {
  const files: { path: string; lines: string[] }[]
  export default files
}
