import { defineConfig } from 'vite'
import { dawnwing } from 'dawnwing/vite'

export default defineConfig({
  plugins: [dawnwing()],
  build: {
    // One file with everything in it, for a normal <script> tag.
    lib: { entry: 'src/main.tsx', formats: ['iife'], name: 'widget', fileName: () => 'widget.js' },
  },
})
