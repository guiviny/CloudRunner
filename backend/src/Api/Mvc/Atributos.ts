// Decorators equivalentes aos atributos do ASP.NET. Eles só registram informações;
// quem cria as rotas a partir delas é MapearController.ts.
import type { ValidationTargets } from 'hono'
import type { z } from 'zod'

export type Politica = 'Anonimo' | 'Logado' | 'Admin' | 'Dono'

export interface Fonte<S extends z.ZodType = z.ZodType> {
  alvo: keyof ValidationTargets
  schema: S
}

export interface Acao {
  verbo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  caminho: string
  fontes: Fonte[]
}

/** Usado só pela documentação OpenAPI. */
export interface Documentacao {
  resumo: string
  respostas: Map<number, z.ZodType | null>
  consome?: string
}

export type Classe = abstract new (...args: never[]) => object
type Valores<F extends Fonte[]> = { [I in keyof F]: F[I] extends Fonte<infer S> ? z.output<S> : never }

const rotas = new WeakMap<object, string>()
const politicas = new WeakMap<object, Politica>()
const acoes = new WeakMap<object, Acao>()
const documentacoes = new WeakMap<object, Documentacao>()

export const rotaDe = (controller: object) => rotas.get(controller)
export const politicaDe = (controller: object) => politicas.get(controller)

/** As ações de um controller, na ordem em que foram escritas. */
export function acoesDe(controller: Classe) {
  return Object.getOwnPropertyNames(controller.prototype).flatMap(nome => {
    const metodo = Object.getOwnPropertyDescriptor(controller.prototype, nome)?.value
    const acao = typeof metodo === 'function' ? acoes.get(metodo) : undefined
    return acao ? [{ nome, metodo, acao, documentacao: documentacoes.get(metodo) }] : []
  })
}

/** Caminho base do controller, depois de /api. */
export const Route = (caminho: string) => (controller: Classe, _: ClassDecoratorContext) => {
  rotas.set(controller, caminho)
}

/** Exige login ou, com 'Admin' e 'Dono', esse nível de acesso. O dono também passa em 'Admin'. */
export const Authorize = (papel?: 'Admin' | 'Dono') => (controller: Classe, _: ClassDecoratorContext) => {
  politicas.set(controller, papel ?? 'Logado')
}

/** Aceita qualquer pessoa, mas identifica quem estiver logado (veja usuarioOpcional). */
export const AllowAnonymous = () => (controller: Classe, _: ClassDecoratorContext) => {
  politicas.set(controller, 'Anonimo')
}

/** De onde vem cada parâmetro da ação, na mesma ordem. O TypeScript confere os tipos. */
export const FromBody = <S extends z.ZodType>(schema: S): Fonte<S> => ({ alvo: 'json', schema })
export const FromQuery = <S extends z.ZodType>(schema: S): Fonte<S> => ({ alvo: 'query', schema })
export const FromRoute = <S extends z.ZodType>(schema: S): Fonte<S> => ({ alvo: 'param', schema })

const http =
  (verbo: Acao['verbo']) =>
  <F extends Fonte[]>(caminho = '/', ...fontes: F) =>
  (metodo: (...args: Valores<F>) => Response | Promise<Response>, _: ClassMethodDecoratorContext) => {
    acoes.set(metodo, { verbo, caminho, fontes })
  }

export const HttpGet = http('GET')
export const HttpPost = http('POST')
export const HttpPut = http('PUT')
export const HttpPatch = http('PATCH')
export const HttpDelete = http('DELETE')

type Metodo = (...args: never[]) => Response | Promise<Response>

const documentar = (alterar: (d: Documentacao) => void) => (metodo: Metodo, _: ClassMethodDecoratorContext) => {
  const d = documentacoes.get(metodo) ?? { resumo: '', respostas: new Map() }
  alterar(d)
  documentacoes.set(metodo, d)
}

/** Frase curta que descreve a rota no Swagger. */
export const EndpointSummary = (resumo: string) => documentar(d => { d.resumo = resumo })

/** Resposta possível. Sem schema: corpo vazio ou, a partir de 400, o formato padrão de erro. */
export const Produces = (status: number, schema: z.ZodType | null = null) =>
  documentar(d => { d.respostas.set(status, schema) })

/** Tipo do corpo quando ele não é JSON. */
export const Consumes = (tipo: string) => documentar(d => { d.consome = tipo })
