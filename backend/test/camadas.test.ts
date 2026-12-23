import { expect, it } from 'vitest'

const arquivos = import.meta.glob('../src/{domain,application,infrastructure}/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const PROIBIDO: Record<string, RegExp> = {
  domain: /^(?!\.\/)/, // só a própria pasta
  application: /^(?!\.\/|\.\.\/domain\/)/,
  infrastructure: /^(?!\.\/|(\.\.\/)+domain\/)/,
}

it('cada camada só importa o que pode (e só a API usa Hono)', () => {
  const violacoes: string[] = []
  for (const [arquivo, codigo] of Object.entries(arquivos)) {
    const camada = arquivo.split('/')[2]!
    for (const [, origem] of codigo.matchAll(/from\s+['"](.+?)['"]/g))
      if (PROIBIDO[camada]!.test(origem!)) violacoes.push(`${arquivo} -> ${origem}`)
  }
  expect(Object.keys(arquivos).length).toBeGreaterThan(10)
  expect(violacoes).toEqual([])
})
