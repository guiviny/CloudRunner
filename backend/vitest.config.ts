import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

const migracoes = await readD1Migrations('./migrations')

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
          SEM_CATALOGO_EM_MEMORIA: 'sim',
        },
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
