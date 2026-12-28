import { expect, it } from 'vitest'
import type { Env } from '../../src/env'
import { Servicos } from '../../src/servicos'

const arquivos = import.meta.glob('../../src/*/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

// Dentro de cada parte, as dependências apontam para o domínio. Bibliotecas só entram na camada api.
const CAMADAS: Record<string, string[]> = {
  domain: ['domain'],
  application: ['application', 'domain'],
  infrastructure: ['infrastructure', 'application', 'domain'],
  api: ['api', 'application', 'domain'],
}

// Além de si mesmo e de shared, cada módulo só usa os listados aqui. Não crie ciclos.
const MODULOS: Record<string, string[]> = {
  conta: ['equipe', 'provas'],
  equipe: [],
  estudo: ['ofensiva', 'provas', 'questoes'],
  favoritas: ['questoes'],
  ofensiva: [],
  provas: ['ofensiva', 'questoes'],
  questoes: ['equipe'],
  ranking: [],
  reportes: ['equipe', 'questoes'],
  shared: [],
}

/** "modules/provas/domain/prova" vira { modulo: 'provas', camada: 'domain' }. */
function local(caminho: string) {
  const [raiz, ...resto] = caminho.split('/')
  const [modulo, camada] = raiz === 'modules' ? resto : [raiz, resto[0]]
  return { modulo: modulo!, camada: camada ?? '' }
}

const lista = Object.entries(arquivos).map(([caminho, codigo]) => {
  const arquivo = caminho.replace('../../src/', '')
  const imports = [...codigo.matchAll(/(?:from|import)\s*\(?\s*['"](.+?)['"]/g)].map(([, origem]) => origem!)
  return { arquivo, codigo, imports, ...local(arquivo) }
})

const internos = lista.flatMap(({ arquivo, modulo, camada, imports }) =>
  imports
    .filter(i => i.startsWith('.'))
    .map(i => new URL(i, `file:///${arquivo}`).pathname.slice(1))
    // Só shared/api conhece os tipos da raiz: o ambiente do Worker e os serviços do contexto
    .filter(destino => !(modulo === 'shared' && camada === 'api' && ['env', 'servicos'].includes(destino)))
    .map(destino => ({ modulo, camada, destino: local(destino), texto: `${arquivo} -> ${destino}` })),
)

it('todo arquivo está em um módulo e em uma camada conhecidos', () => {
  expect(new Set(lista.map(a => a.modulo))).toEqual(new Set(Object.keys(MODULOS)))
  expect(lista.filter(a => !CAMADAS[a.camada]).map(a => a.arquivo)).toEqual([])
})

it('cada camada só importa o que pode', () => {
  const erradas = internos.filter(i => !CAMADAS[i.camada]!.includes(i.destino.camada)).map(i => i.texto)
  const bibliotecas = lista.filter(a => a.camada !== 'api' && a.imports.some(i => !i.startsWith('.'))).map(a => a.arquivo)
  expect([...erradas, ...bibliotecas]).toEqual([])
})

it('cada módulo só usa shared e os módulos permitidos', () => {
  const erradas = internos.filter(({ modulo, destino }) => ![modulo, 'shared', ...MODULOS[modulo]!].includes(destino.modulo))
  expect(erradas.map(i => i.texto)).toEqual([])
})

it('as rotas só recebem serviços, nunca os repositórios', () => {
  const recebidos = Object.values(new Servicos({} as Env)).map(s => s.constructor.name)
  expect(recebidos.filter(nome => !nome.startsWith('Servico'))).toEqual([])
})
