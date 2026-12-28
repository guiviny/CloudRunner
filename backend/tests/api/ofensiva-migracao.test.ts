import { applyD1Migrations, reset } from 'cloudflare:test'
import { beforeEach, expect, it } from 'vitest'
import { env } from './ajuda'

const posicao = env.MIGRACOES.findIndex(m => m.name.startsWith('0006'))

beforeEach(async () => {
  await reset()
  await applyD1Migrations(env.DB, env.MIGRACOES.slice(0, posicao))
})

it('preenche o passado com os acertos das provas entregues com login, por dia de Brasília', async () => {
  for (const id of ['ana', 'bia'])
    await env.DB.prepare('INSERT INTO usuarios VALUES (?1, ?1, ?1, ?1, 0)').bind(id).run()
  const provas: [usuario: string | null, entrega: string | null, acertos: number | null][] = [
    ['ana', '2026-12-10T02:59:59Z', 3], // ainda dia 9 em Brasília
    ['ana', '2026-12-10T03:00:00Z', 4],
    ['ana', '2026-12-10T20:00:00Z', 5],
    ['ana', '2026-12-11T12:00:00Z', 0], // pode ter ficado toda em branco
    ['ana', null, null], // não entregue
    ['bia', '2026-12-10T12:00:00Z', 7],
    [null, '2026-12-10T12:00:00Z', 8], // visitante
  ]
  for (const [i, [usuario, entrega, acertos]] of provas.entries())
    await env.DB.prepare(
      `INSERT INTO provas (id, usuario_id, questoes, total, iniciada_em, expira_em, finalizada_em, acertos)
       VALUES (?, ?, '[]', 10, 0, 0, ?, ?)`,
    ).bind(String(i), usuario, entrega && Date.parse(entrega), acertos).run()

  await applyD1Migrations(env.DB, env.MIGRACOES)

  const { results } = await env.DB.prepare('SELECT * FROM atividade_diaria ORDER BY usuario_id, dia').all()
  expect(results).toEqual([
    { usuario_id: 'ana', dia: '2026-12-09', respostas: 3 },
    { usuario_id: 'ana', dia: '2026-12-10', respostas: 9 },
    { usuario_id: 'bia', dia: '2026-12-10', respostas: 7 },
  ])
})
