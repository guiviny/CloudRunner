import { expect, it } from 'vitest'

const arquivos = import.meta.glob('../../src/{Domain,Application,Infrastructure}/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

// Equivale às referências entre projetos de uma solução .NET
const REFERENCIAS: Record<string, string[]> = {
  Domain: ['Domain'],
  Application: ['Application', 'Domain'],
  Infrastructure: ['Infrastructure', 'Application', 'Domain'],
}

it('cada camada só importa o que pode (e só a Api usa Hono)', () => {
  const violacoes: string[] = []
  const camadas = new Set<string>()
  for (const [arquivo, codigo] of Object.entries(arquivos)) {
    const camada = arquivo.split('/')[3]!
    camadas.add(camada)
    for (const [, origem] of codigo.matchAll(/(?:from|import)\s*\(?\s*['"](.+?)['"]/g))
      if (!REFERENCIAS[camada]!.some(c => origem!.startsWith(`#${c}/`))) violacoes.push(`${arquivo} -> ${origem}`)
  }
  expect([...camadas].sort()).toEqual(['Application', 'Domain', 'Infrastructure'])
  expect(violacoes).toEqual([])
})
