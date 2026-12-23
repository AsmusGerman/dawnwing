import { defineConfig } from 'tsdown'

export default defineConfig([
  {
    // What runs in the page. One build, so that every entry shares the same signals.
    entry: {
      index: 'src/index.ts',
      debug: 'src/debug.ts',
      router: 'src/router/index.ts',
      form: 'src/form/index.ts',
      runtime: 'src/render/runtime.ts',
      'jsx-runtime': 'src/jsx-runtime.ts',
    },
    platform: 'browser',
    target: 'es2022',
    dts: true,
  },
  {
    // What runs on your computer: in Vite, and as a command.
    entry: { vite: 'src/compiler/vite.ts', cli: 'src/doctor/cli.ts' },
    platform: 'node',
    fixedExtension: false,
    dts: true,
    clean: false,
  },
  {
    // `npm create dawnwing`, a package of its own.
    entry: { index: 'create/src/index.ts' },
    outDir: 'create/dist',
    platform: 'node',
    fixedExtension: false,
    dts: false,
  },
])
