import { applyD1Migrations, reset } from 'cloudflare:test'
import { env as ambiente } from 'cloudflare:workers'
import { beforeEach } from 'vitest'
import { controllers, criarApp } from '#Api/App'
import type { Env } from '#Api/Common/Ambiente'
import { montar } from '#Api/Extensions/InjecaoDeDependencia'
import { acoesDe, rotaDe } from '#Api/Mvc/Atributos'
import { respostasDe } from '#Api/OpenApi/GeradorOpenApi'
import { Questao } from '#Domain/Entities/Questao'
import { QuestaoRepository } from '#Infrastructure/Data/Repositories/QuestaoRepository'

export const env = ambiente as unknown as Env & { MIGRACOES: Parameters<typeof applyD1Migrations>[1] }

/** Google falso: o "código" recebido no retorno é o e-mail da pessoa e, se houver, o nome: "ana@x.test|Ana Lima". */
export const app = criarApp(e =>
  montar(e, {
    urlDeLogin: d => `https://google.test/?state=${d.estado}`,
    identificar: async d => {
      const [email, nome] = d.codigo.split('|')
      return { googleId: `g-${email}`, email: email!, nome }
    },
  }),
)

export function usarBancoLimpo() {
  beforeEach(async () => {
    await reset()
    await applyD1Migrations(env.DB, env.MIGRACOES)
  })
}

const documentadas = controllers.flatMap(({ classe }) =>
  acoesDe(classe).map(({ acao, documentacao }) => ({
    verbo: acao.verbo,
    padrao: new RegExp(`^${rotaDe(classe)}${acao.caminho === '/' ? '' : acao.caminho.replace(/:\w+/g, '[^/]+')}$`),
    respostas: respostasDe(classe, acao, documentacao),
  })),
)

/** Falha se a API devolver algo diferente do que o Swagger declara. */
function conferirComDocumentacao(metodo: string, caminho: string, status: number, texto: string) {
  const rota = documentadas.find(d => d.verbo === metodo && d.padrao.test(caminho.split('?')[0]!))
  if (!rota) return
  const schema = rota.respostas.get(status)
  if (schema === undefined) throw new Error(`${metodo} ${caminho} devolveu ${status}, que não está no Swagger`)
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
    Array.from({ length: n }, (_, i) =>
      Questao.criar({
        topico,
        enunciado: `${topico} ${i}`,
        alternativas: [
          { texto: 'certa', correta: true },
          { texto: 'errada 1', correta: false },
          { texto: 'errada 2', correta: false },
        ],
        explicacao: 'porque sim',
      }),
    ),
  )
  return new QuestaoRepository(env.DB).salvarTodas(novas, null, 1)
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
