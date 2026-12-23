// Decorators equivalentes aos atributos do ASP.NET. Eles só registram informações;
// quem cria as rotas a partir delas é MapearController.ts.
import type { ValidationTargets } from 'hono'
import type { z } from 'zod'

export type Politica = 'Anonimo' | 'Logado' | 'Admin'

export interface Fonte<S extends z.ZodType = z.ZodType> {
  alvo: keyof ValidationTargets
  schema: S
}

export interface Acao {
  verbo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  caminho: string
  fontes: Fonte[]
}

type Classe = abstract new (...args: never[]) => object
type Valores<F extends Fonte[]> = { [I in keyof F]: F[I] extends Fonte<infer S> ? z.output<S> : never }

const rotas = new WeakMap<object, string>()
const politicas = new WeakMap<object, Politica>()
const acoes = new WeakMap<object, Acao>()

export const rotaDe = (controller: object) => rotas.get(controller)
export const politicaDe = (controller: object) => politicas.get(controller)
export const acaoDe = (metodo: object) => acoes.get(metodo)

/** Caminho base do controller, depois de /api. */
export const Route = (caminho: string) => (controller: Classe, _: ClassDecoratorContext) => {
  rotas.set(controller, caminho)
}

/** Exige login ou, com 'Admin', um administrador. */
export const Authorize = (papel?: 'Admin') => (controller: Classe, _: ClassDecoratorContext) => {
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
