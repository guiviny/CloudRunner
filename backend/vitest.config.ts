import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { transform } from 'esbuild'
import { defineConfig, type Plugin } from 'vitest/config'

const migracoes = await readD1Migrations('./src/Infrastructure/Data/Migrations')

/** O Vitest ainda não converte decorators (@HttpGet); usa o mesmo compilador do Wrangler. */
const decorators: Plugin = {
  name: 'decorators',
  enforce: 'pre',
  transform(codigo, id) {
    if (!/Controllers[\\/]\w+Controller\.ts$/.test(id)) return
    return transform(codigo, { loader: 'ts', target: 'es2024', sourcefile: id, sourcemap: true })
  },
}

export default defineConfig({
  plugins: [
    decorators,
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
