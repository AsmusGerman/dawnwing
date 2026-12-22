import { defineConfig } from 'tsdown'

export default defineConfig([
  {
    // What runs in the page. One build, so that every entry shares the same signals.
    entry: {
      index: 'src/index.ts',
      router: 'src/router/index.ts',
      runtime: 'src/render/runtime.ts',
      'jsx-runtime': 'src/jsx-runtime.ts',
    },
    platform: 'browser',
    target: 'es2022',
    dts: true,
  },
  {
    // What runs in Vite.
    entry: { vite: 'src/compiler/vite.ts' },
    platform: 'node',
    fixedExtension: false,
    dts: true,
    clean: false,
  },
])
