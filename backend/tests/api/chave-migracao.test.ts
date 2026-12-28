import { applyD1Migrations, reset } from 'cloudflare:test'
import { beforeEach, expect, it } from 'vitest'
import { Questao } from '../../src/modules/questoes/domain/questao'
import { chamar, entrar, env, usarBancoLimpo } from './ajuda'

const posicao = env.MIGRACOES.findIndex(m => m.name.startsWith('0011'))

usarBancoLimpo()
// Volta para antes da migração
beforeEach(async () => {
  await reset()
  await applyD1Migrations(env.DB, env.MIGRACOES.slice(0, posicao))
})

const ENUNCIADOS = [
  'É POSSÍVEL?',
  'ÁÀÂÃÉÊÍÓÔÕÚÜÇ áàâãéêíóôõúüç ABC',
  // Tudo que o trim() do JavaScript tira das pontas; no meio, fica
  '\t\n\v\f\r \u00a0\u1680\u2000\u2005\u200a\u2028\u2029\u202f\u205f\u3000\ufeffAção  de\u00a0Nuvem\ufeff\u3000\r\n',
]

/** Como a versão da API anterior à migração grava: sem a chave. */
const salvarSemChave = async (ativa = 1) => {
  for (const enunciado of ENUNCIADOS)
    await env.DB.prepare(
      `INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em, autor_id, ativa)
       VALUES ('Conceitos de nuvem', ?, '[]', '[]', '', 0, NULL, ?)`,
    ).bind(enunciado, ativa).run()
}

const conferirChaves = async (total: number) => {
  const { results } = await env.DB.prepare('SELECT enunciado, chave, origem FROM questoes').all<{ enunciado: string; chave: string; origem: null }>()
  expect(results).toHaveLength(total)
  for (const { enunciado, chave, origem } of results) expect([chave, origem]).toEqual([Questao.chave(enunciado), null])
}

it('preenche a chave das questões existentes, ativas ou não, como Questao.chave', async () => {
  await salvarSemChave()
  await salvarSemChave(0)
  await applyD1Migrations(env.DB, env.MIGRACOES)
  await conferirChaves(6)
})

it('entre a migração e o deploy, preenche a chave do que a versão anterior grava, e a importação reconhece as repetidas', async () => {
  await applyD1Migrations(env.DB, env.MIGRACOES)
  await salvarSemChave()
  await conferirChaves(3)

  const nova = (enunciado: string) => ({
    topico: 'Conceitos de nuvem', enunciado,
    alternativas: [{ texto: 'certa', correta: true }, { texto: 'errada', correta: false }],
  })
  const r = await chamar('POST', '/admin/questoes/importar', [nova('é possível?'), nova('Outra?')], await entrar('admin@escola.test'))
  expect([r.status, r.corpo.erro.detalhes]).toEqual([400, ['questão 1: já está cadastrada']])
  await conferirChaves(3)
})
