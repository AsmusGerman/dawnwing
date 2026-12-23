import { defineConfig } from 'vite'
import { dawnwing } from 'dawnwing/vite'
import { sources } from './build/sources.ts'

// The site can live anywhere: `BASE=/dawnwing/ bun run site:build`.
export default defineConfig({ base: process.env.BASE ?? '/', plugins: [dawnwing(), sources()] })
