import fs from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const PREMIUM_BRAND = JSON.parse(
  fs.readFileSync(new URL('./src/config/brand.premium.json', import.meta.url), 'utf8'),
) as {
  displayName: string
  description: string
  themeColorDark: string
  favicon: string
  manifest: string
}

function editionHtmlPlugin(): Plugin {
  const isPremium = process.env.VITE_EDITION === 'premium'
  return {
    name: 'edition-html-transform',
    transformIndexHtml(html) {
      if (!isPremium) return html
      return html
        .replace(/<title>MUGEN<\/title>/, `<title>${PREMIUM_BRAND.displayName}</title>`)
        .replace(
          /content="#2E6F40"/,
          `content="${PREMIUM_BRAND.themeColorDark}"`,
        )
        .replace(
          /content="MUGEN — Habits, Notes & Focus Timer in one local-first bullet-journal dashboard\."/,
          `content="${PREMIUM_BRAND.description}"`,
        )
        .replace(/href="\/favicon\.svg"/, `href="${PREMIUM_BRAND.favicon}"`)
        .replace(/href="\/manifest\.webmanifest"/, `href="${PREMIUM_BRAND.manifest}"`)
        .replace(
          /<\/head>/,
          `  <meta property="og:title" content="${PREMIUM_BRAND.displayName}" />\n    <meta property="og:description" content="${PREMIUM_BRAND.description}" />\n    <meta property="og:type" content="website" />\n  </head>`,
        )
        // Premium bundles fonts locally via @fontsource-variable; strip external Google Fonts CDN
        .replace(/<link[^>]*fonts\.googleapis\.com[^>]*>\s*/g, '')
        .replace(/<link[^>]*fonts\.gstatic\.com[^>]*>\s*/g, '')
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), editionHtmlPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase'
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor'
          }
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
})
