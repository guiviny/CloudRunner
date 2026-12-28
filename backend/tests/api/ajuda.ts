import { applyD1Migrations, reset } from 'cloudflare:test'
import { env as ambiente } from 'cloudflare:workers'
import { afterEach, beforeEach, vi } from 'vitest'
import type { z } from 'zod'
import app from '../../src'
import type { Env } from '../../src/env'
import { FabricaDeQuestoes } from '../../src/modules/questoes/domain/fabrica'
import { QuestoesD1 } from '../../src/modules/questoes/infrastructure/questoes-d1'

export { app }
export const env = ambiente as unknown as Env & { MIGRACOES: Parameters<typeof applyD1Migrations>[1] }

/** Google falso: o "código" recebido no retorno é o e-mail da pessoa e, se houver, o nome: "ana@x.test|Ana Lima". */
async function googleFalso(url: string, init: RequestInit) {
  if (url === 'https://oauth2.googleapis.com/token')
    return Response.json({ access_token: (init.body as URLSearchParams).get('code') })
  const [email, name] = new Headers(init.headers).get('authorization')!.replace('Bearer ', '').split('|')
  return Response.json({ sub: `g-${email}`, email, email_verified: true, name })
}

export function usarBancoLimpo() {
  beforeEach(async () => {
    vi.stubGlobal('fetch', googleFalso)
    await reset()
    await applyD1Migrations(env.DB, env.MIGRACOES)
  })
  afterEach(() => vi.unstubAllGlobals())
}

const documentadas = app.openAPIRegistry.definitions.flatMap(d => {
  if (d.type !== 'route') return []
  const { method, path, responses } = d.route
  return [{ metodo: method.toUpperCase(), padrao: new RegExp(`^${path.replace(/\/$/, '').replace(/\{\w+\}/g, '[^/]+')}$`), responses }]
})

/** Falha se a API devolver algo diferente do que o Swagger declara. */
function conferirComDocumentacao(metodo: string, caminho: string, status: number, texto: string) {
  const rota = documentadas.find(d => d.metodo === metodo && d.padrao.test(`/api${caminho.split('?')[0]}`))
  if (!rota) return
  const resposta = rota.responses[status]
  if (!resposta) throw new Error(`${metodo} ${caminho} devolveu ${status}, que não está no Swagger`)
  const schema = 'content' in resposta ? ((resposta.content as Record<string, { schema: z.ZodType }> | undefined)?.['application/json']?.schema) : undefined
  if (schema) schema.parse(JSON.parse(texto))
  else if (texto) throw new Error(`${metodo} ${caminho} devolveu corpo, mas o Swagger diz que não há`)
}

export async function chamar(metodo: string, caminho: string, corpo?: unknown, cookie?: string) {
  const headers: Record<string, string> = { origin: 'https://app.test' } // como um navegador
  if (cookie) headers.cookie = cookie
  if (corpo !== undefined) headers['content-type'] = 'application/json'
  const r = await app.request(
    `https://app.test/api${caminho}`,
    { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) },
    env,
  )
  const texto = await r.text()
  conferirComDocumentacao(metodo, caminho, r.status, texto)
  return { status: r.status, corpo: texto ? JSON.parse(texto) : null, texto }
}

export async function entrar(email: string): Promise<string> {
  const inicio = await app.request('https://app.test/api/auth/google', {}, env)
  const estado = new URL(inicio.headers.get('location')!).searchParams.get('state')
  const r = await app.request(
    `https://app.test/api/auth/google/retorno?state=${estado}&code=${encodeURIComponent(email)}`,
    { headers: { cookie: inicio.headers.getSetCookie()[0]!.split(';')[0]! } },
    env,
  )
  return r.headers.getSetCookie().find(c => c.startsWith('sessao='))!.split(';')[0]!
}

export async function semear(porTopico: Record<string, number>) {
  const novas = Object.entries(porTopico).flatMap(([topico, n]) =>
    Array.from({ length: n }, (_, i) => ({
      ...FabricaDeQuestoes.criar({
        topico: 'Tecnologia e serviços em nuvem',
        enunciado: `${topico} ${i}`,
        alternativas: [
          { texto: 'certa', correta: true },
          { texto: 'errada 1', correta: false },
          { texto: 'errada 2', correta: false },
        ],
        explicacao: 'porque sim',
      }),
      topico, // nomes curtos, fora da lista oficial, deixam os testes mais fáceis de ler
    })),
  )
  return new QuestoesD1(env.DB).salvar(novas, null)
}

/** Responde certo nas primeiras `acertos` questões e deixa as demais em branco. */
export const respostas = (questoes: any[], acertos = questoes.length) =>
  questoes.slice(0, acertos).map(q => ({
    questaoId: q.id,
    alternativas: [q.alternativas.find((a: any) => a.texto === 'certa').id],
  }))

export async function fazerProva(cookie: string | undefined, quantidade: number, acertos: number) {
  const prova = (await chamar('POST', '/provas', { quantidade }, cookie)).corpo
  return chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes, acertos) }, cookie)
}
