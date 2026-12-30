import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Tests run in a zone with daylight saving, so date math is checked across both changes.
if (process.env.VITEST) process.env.TZ = 'America/New_York'

export default defineConfig({
  base: '/mosaic/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
  },
})
