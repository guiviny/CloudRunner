import { applyD1Migrations, reset } from 'cloudflare:test'
import { beforeEach, expect, it } from 'vitest'
import { chamar, env } from './ajuda'

const posicao = env.MIGRACOES.findIndex(m => m.name.startsWith('0010'))

/** A consulta de antes da migração, que somava todas as provas. */
const ANTIGA = `SELECT RANK() OVER (ORDER BY SUM(melhor) DESC) AS posicao, u.apelido, SUM(melhor) AS pontos
  FROM (
    SELECT usuario_id, MAX(pontos) AS melhor FROM provas WHERE vale_ranking = 1
    GROUP BY usuario_id, date(finalizada_em / 1000, 'unixepoch', '-3 hours')
  ) d JOIN usuarios u ON u.id = d.usuario_id
  GROUP BY u.id HAVING SUM(melhor) > 0 ORDER BY posicao, u.apelido LIMIT 100`
const antigo = async () => (await env.DB.prepare(ANTIGA).all()).results
const novo = async () => (await chamar('GET', '/ranking')).corpo.ranking

let provas = 0
/** Inicia e entrega com os mesmos comandos da API que está no ar. */
function comandos(usuario: string | null, entrega: string | null, pontos: number, vale = 1) {
  const id = String(provas++)
  const iniciar = env.DB
    .prepare(`INSERT INTO provas (id, usuario_id, questoes, total, iniciada_em, expira_em) VALUES (?, ?, '[]', 10, 0, 0)`)
    .bind(id, usuario)
  if (!entrega) return [iniciar]
  const finalizar = env.DB
    .prepare('UPDATE provas SET finalizada_em = ?, acertos = ?, pontos = ?, vale_ranking = ? WHERE id = ? AND finalizada_em IS NULL')
    .bind(Date.parse(entrega), pontos / 10, pontos, vale, id)
  return [iniciar, finalizar]
}
const entregar = (...prova: Parameters<typeof comandos>) => env.DB.batch(comandos(...prova))
const cadastro = (id: string, apelido = id) =>
  env.DB.prepare('INSERT INTO usuarios VALUES (?1, ?1, ?1, ?2, 0)').bind(id, apelido)
const cadastrar = (id: string) => cadastro(id).run()

beforeEach(async () => {
  await reset()
  await applyD1Migrations(env.DB, env.MIGRACOES.slice(0, posicao))
})

it('preenche o passado e segue contando as provas novas, com o mesmo resultado de antes', async () => {
  for (const nome of ['ana', 'Bia', 'caio', 'duda', 'eva']) await cadastrar(nome)
  await entregar('ana', '2026-12-10T02:59:59Z', 30) // ainda dia 9 em Brasília
  await entregar('ana', '2026-12-10T03:00:00Z', 40)
  await entregar('ana', '2026-12-10T20:00:00Z', 60)
  await entregar('ana', '2026-12-11T12:00:00Z', 200, 0) // não vale ranking
  await entregar('Bia', '2026-12-10T12:00:00Z', 90) // empata com a ana
  await entregar('caio', '2026-12-10T12:00:00Z', 50)
  await entregar('duda', '2026-12-10T12:00:00Z', 0) // sem pontos, fica de fora
  await entregar('eva', null, 0)
  await entregar(null, '2026-12-10T12:00:00Z', 100) // visitante

  await applyD1Migrations(env.DB, env.MIGRACOES)
  expect(await novo()).toEqual([
    { posicao: 1, apelido: 'ana', pontos: 90 },
    { posicao: 1, apelido: 'Bia', pontos: 90 },
    { posicao: 3, apelido: 'caio', pontos: 50 },
  ])
  expect(await novo()).toEqual(await antigo())

  await entregar('ana', '2026-12-10T21:00:00Z', 70) // melhora o dia 10: soma só a diferença
  await entregar('ana', '2026-12-10T22:00:00Z', 20) // pior: não muda
  await entregar('caio', '2026-12-12T12:00:00Z', 60) // outro dia: soma inteira
  await entregar('duda', '2026-12-12T12:00:00Z', 10)
  await entregar('eva', '2026-12-12T12:00:00Z', 80, 0)
  expect(await novo()).toEqual([
    { posicao: 1, apelido: 'caio', pontos: 110 },
    { posicao: 2, apelido: 'ana', pontos: 100 },
    { posicao: 3, apelido: 'Bia', pontos: 90 },
    { posicao: 4, apelido: 'duda', pontos: 10 },
  ])
  expect(await novo()).toEqual(await antigo())
})

it('dá o mesmo que a consulta antiga com muitos alunos, empates e trocas de apelido', async () => {
  const sortear = (n: number) => Math.floor(Math.random() * n)
  await env.DB.batch(Array.from({ length: 130 }, (_, i) => cadastro(`u${i}`, `${i % 2 ? 'Aluno' : 'aluno'} ${i}`)))
  const entregarVarias = (quantas: number) =>
    env.DB.batch(Array.from({ length: quantas }, (_, i) =>
      comandos(`u${i % 130}`, new Date(Date.UTC(2026, 11, 10 + sortear(3), sortear(24))).toISOString(), sortear(5) * 10, sortear(5) ? 1 : 0),
    ).flat())
  await entregarVarias(260)
  await applyD1Migrations(env.DB, env.MIGRACOES)
  expect(await novo()).toEqual(await antigo())
  await entregarVarias(260)
  for (let i = 0; i < 130; i += 10) await env.DB.prepare('UPDATE usuarios SET apelido = ? WHERE id = ?').bind(`Novo ${i}`, `u${i}`).run()
  expect(await novo()).toHaveLength(100)
  expect(await novo()).toEqual(await antigo())
})

it('excluir a conta tira o aluno do ranking', async () => {
  await cadastrar('ana')
  await cadastrar('bia')
  await applyD1Migrations(env.DB, env.MIGRACOES)
  for (const nome of ['ana', 'bia']) await entregar(nome, '2026-12-10T12:00:00Z', 50)
  await env.DB.prepare("DELETE FROM usuarios WHERE id = 'ana'").run()
  expect(await novo()).toEqual([{ posicao: 1, apelido: 'bia', pontos: 50 }])
  for (const tabela of ['ranking', 'melhores_do_dia'])
    expect(await env.DB.prepare(`SELECT COUNT(*) n FROM ${tabela}`).first('n')).toBe(1)
})
