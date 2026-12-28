import { expect, it, vi } from 'vitest'
import { MISTURA_DO_NIVEL } from '../../src/modules/provas/domain/nivel'
import { PESOS_DA_PROVA } from '../../src/modules/questoes/domain/topicos'
import { Catalogo } from '../../src/modules/questoes/infrastructure/catalogo'
import { QuestoesD1 } from '../../src/modules/questoes/infrastructure/questoes-d1'
import { RankingD1 } from '../../src/modules/ranking/infrastructure/ranking-d1'
import { entrar, env, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

// O plano Free lê até 5 milhões de linhas por dia: estes testes falham se uma consulta voltar a ser cara.

/** Soma as linhas lidas por tudo o que `usar` consultar com .all(). */
async function linhasLidas(usar: (db: D1Database) => Promise<unknown>) {
  let lidas = 0
  const observar = (s: D1PreparedStatement): D1PreparedStatement =>
    ({
      bind: (...valores: unknown[]) => observar(s.bind(...valores)),
      all: async () => {
        const r = await s.all()
        lidas += r.meta.rows_read
        return r
      },
    }) as unknown as D1PreparedStatement
  await usar({ prepare: (sql: string) => observar(env.DB.prepare(sql)) } as unknown as D1Database)
  return lidas
}

it('o sorteio lê até 2 linhas por questão ativa, mais as respostas do aluno e as escolhidas', async () => {
  const [ATIVAS, RESPONDIDAS, QUANTIDADE] = [400, 150, 65]
  await semear(Object.fromEntries(PESOS_DA_PROVA.map(p => [p.topico, 125])))
  await env.DB.prepare('UPDATE questoes SET ativa = 0 WHERE id % 5 = 0').run()
  await entrar('ana@x.test')
  const ana = (await env.DB.prepare('SELECT id FROM usuarios').first<string>('id'))!
  await env.DB.prepare('INSERT INTO primeiras_respostas (questao_id, usuario_id, acertou) SELECT id, ?, 0 FROM questoes LIMIT ?').bind(ana, RESPONDIDAS).run()

  const prova = { topicos: [], pesos: PESOS_DA_PROVA, priorizarIneditasDe: ana, mistura: MISTURA_DO_NIVEL.avancado }
  for (const filtro of [{ topicos: [] }, prova, { topicos: [], apenas: { situacao: 'ineditas' as const, usuarioId: ana } }])
    expect(await linhasLidas(db => new QuestoesD1(db).sortear(QUANTIDADE, filtro))).toBeLessThanOrEqual(
      2 * ATIVAS + 2 * RESPONDIDAS + 4 * QUANTIDADE,
    )
})

it('com a lista em memória, o sorteio lê só as escolhidas, e mudar as questões a renova', async () => {
  await semear({ S3: 200 })
  const catalogo = new Catalogo(60_000)
  const sortear = (quantidade: number) => linhasLidas(db => new QuestoesD1(db, catalogo).sortear(quantidade, { topicos: [] }))
  expect(await sortear(10)).toBeGreaterThanOrEqual(200)
  expect(await sortear(10)).toBeLessThanOrEqual(4 * 10)

  const questoes = new QuestoesD1(env.DB, catalogo)
  const [sorteada] = await questoes.sortear(1, { topicos: [] })
  await questoes.desativar(sorteada!.id)
  const restantes = await questoes.sortear(65, { topicos: [], exceto: [] })
  expect(restantes.map(q => q.id)).not.toContain(sorteada!.id)
  expect(await sortear(10)).toBeLessThanOrEqual(4 * 10)
})

it('a lista em memória vence sozinha, para mudanças feitas em outra máquina', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    const catalogo = new Catalogo(60_000)
    let leituras = 0
    const ler = async () => [{ id: ++leituras, topico: 'S3', responderam: 0, acertaram: 0 }]
    await catalogo.obter(ler)
    vi.advanceTimersByTime(59_999)
    expect((await catalogo.obter(ler))[0]!.id).toBe(1)
    vi.advanceTimersByTime(1)
    expect((await catalogo.obter(ler))[0]!.id).toBe(2)
  } finally {
    vi.useRealTimers()
  }
})

it('o ranking lê só os primeiros, por mais provas e empates que haja', async () => {
  await env.DB.prepare(
    `WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 300)
     INSERT INTO usuarios (id, google_id, email, apelido, criado_em) SELECT i, i, i, 'Aluno ' || i, 0 FROM n`,
  ).run()
  await env.DB.prepare(
    `WITH RECURSIVE n (i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 2999)
     INSERT INTO provas (id, usuario_id, questoes, total, iniciada_em, expira_em) SELECT i, 1 + i % 300, '[]', 10, 0, 0 FROM n`,
  ).run()
  await env.DB.prepare('UPDATE provas SET finalizada_em = id * 40000000, acertos = 5, pontos = 50, vale_ranking = 1').run()
  expect(await linhasLidas(db => new RankingD1(db).primeiros(100))).toBeLessThanOrEqual(200)
})
