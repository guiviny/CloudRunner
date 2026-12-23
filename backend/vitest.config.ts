import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

const migracoes = await readD1Migrations('./src/Infrastructure/Data/Migrations')

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          MIGRACOES: migracoes,
          ADMIN_EMAILS: 'Admin@escola.test',
          GOOGLE_CLIENT_ID: 'id-teste',
          GOOGLE_CLIENT_SECRET: 'segredo-teste',
        },
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
