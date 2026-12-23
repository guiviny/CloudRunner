import { z } from 'zod'
import { COOKIE_DE_SESSAO } from '#Api/Common/CookieDeSessao'
import { type Acao, acoesDe, type Classe, type Documentacao, type Politica, politicaDe, rotaDe } from '#Api/Mvc/Atributos'
import { ErroResponse } from '#Api/Responses/ErroResponse'

type Json = Record<string, any>

const DESCRICAO: Record<number, string> = {
  200: 'Sucesso',
  201: 'Criado',
  204: 'Sucesso, sem corpo',
  302: 'Redirecionamento',
  400: 'Dados inválidos',
  401: 'É preciso entrar na conta',
  403: 'Sem permissão',
  404: 'Não encontrado',
  409: 'Conflito com o estado atual',
}

const SEGURANCA: Record<Politica, Json[]> = {
  Anonimo: [{}, { sessao: [] }], // login opcional
  Logado: [{ sessao: [] }],
  Admin: [{ sessao: [] }],
  Dono: [{ sessao: [] }],
}

/** Respostas declaradas com @Produces mais as que vêm da validação e do @Authorize. */
export function respostasDe(classe: Classe, acao: Acao, doc?: Documentacao): Map<number, z.ZodType | null> {
  const politica = politicaDe(classe)
  const automaticas = [
    ...(acao.fontes.length ? [400] : []),
    ...(politica && politica !== 'Anonimo' ? [401] : []),
    ...(politica === 'Admin' || politica === 'Dono' ? [403] : []),
  ]
  const todas = [...automaticas.map(s => [s, null] as const), ...(doc?.respostas ?? [])]
  return new Map(todas.sort(([a], [b]) => a - b).map(([s, schema]) => [s, s >= 400 ? ErroResponse : schema]))
}

/** Monta o documento OpenAPI 3.1 a partir dos decorators e dos schemas dos controllers. */
export function gerarOpenApi(classes: Classe[]): Json {
  const schemas: Json = {}

  const converter = (schema: z.ZodType, io: 'input' | 'output'): Json => {
    const { $schema, $defs = {}, ...raiz } = z.toJSONSchema(schema, { io }) as Json
    const ajustar = (valor: unknown): any => {
      if (Array.isArray(valor)) return valor.map(ajustar)
      if (typeof valor !== 'object' || valor === null) return valor
      return Object.fromEntries(
        Object.entries(valor).map(([k, v]) => [
          k,
          k === '$ref' && typeof v === 'string' ? v.replace('#/$defs/', '#/components/schemas/') : ajustar(v),
        ]),
      )
    }
    // Schemas com .meta({ id }) viram componentes, e o próprio Zod já aponta para eles
    for (const [nome, def] of Object.entries($defs)) schemas[nome] = ajustar(def)
    return ajustar(raiz)
  }

  const paths: Json = {}
  for (const classe of classes) {
    const tag = classe.name.replace(/Controller$/, '')
    const politica = politicaDe(classe)
    for (const { nome, acao, documentacao } of acoesDe(classe)) {
      const caminho = `/api${rotaDe(classe)}${acao.caminho === '/' ? '' : acao.caminho}`.replace(/:(\w+)/g, '{$1}')
      const corpo = acao.fontes.find(f => f.alvo === 'json')
      const tipo = documentacao?.consome ?? 'application/json'

      const parameters = acao.fontes
        .filter(f => f.alvo !== 'json')
        .flatMap(f => {
          const { properties = {}, required = [] } = converter(f.schema, 'input')
          return Object.entries<Json>(properties).map(([name, { description, ...schema }]) => ({
            name,
            in: f.alvo === 'param' ? 'path' : 'query',
            required: f.alvo === 'param' || required.includes(name),
            ...(description && { description }),
            schema,
          }))
        })

      ;(paths[caminho] ??= {})[acao.verbo.toLowerCase()] = {
        tags: [tag],
        operationId: `${tag}_${nome}`,
        summary: documentacao?.resumo,
        security: politica ? SEGURANCA[politica] : [],
        ...(parameters.length && { parameters }),
        ...((corpo || documentacao?.consome) && {
          requestBody: {
            required: true,
            content: { [tipo]: { schema: corpo ? converter(corpo.schema, 'input') : { type: 'string' } } },
          },
        }),
        responses: Object.fromEntries(
          [...respostasDe(classe, acao, documentacao)].map(([status, schema]) => [
            status,
            {
              description: DESCRICAO[status] ?? 'Resposta',
              ...(schema && { content: { 'application/json': { schema: converter(schema, 'output') } } }),
            },
          ]),
        ),
      }
    }
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'API de simulados',
      version: '1.0.0',
      description: 'O login usa um cookie httpOnly, enviado sozinho pelo navegador. Todo erro segue ErroResponse.',
    },
    paths,
    components: {
      schemas,
      securitySchemes: { sessao: { type: 'apiKey', in: 'cookie', name: COOKIE_DE_SESSAO } },
    },
  }
}
