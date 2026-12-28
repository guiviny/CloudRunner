import { describe, expect, it } from 'vitest'
import { chamar, entrar, env, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('equipe', () => {
  const dono = () => entrar('admin@escola.test')
  const questao = {
    topico: 'Tecnologia e serviços em nuvem', enunciado: 'Qual?',
    alternativas: [{ texto: 'certa', correta: true }, { texto: 'errada', correta: false }],
  }

  it('dono adiciona admin antes do primeiro login, e a remoção vale na hora', async () => {
    const d = await dono()
    const novo = await chamar('POST', '/admin/equipe', { email: ' Prof@X.test ' }, d)
    expect([novo.status, novo.corpo.email, novo.corpo.apelido]).toEqual([201, 'prof@x.test', null])

    const prof = await entrar('prof@x.test')
    const eu = (await chamar('GET', '/eu', undefined, prof)).corpo
    expect(eu).toMatchObject({ admin: true, dono: false })
    expect((await chamar('POST', '/admin/questoes', questao, prof)).status).toBe(201)
    expect((await chamar('GET', '/admin/questoes', undefined, d)).corpo.questoes[0].autor).toBe(eu.apelido)
    expect((await chamar('GET', '/admin/equipe', undefined, d)).corpo).toMatchObject({
      donos: ['admin@escola.test'],
      admins: [{ email: 'prof@x.test', apelido: eu.apelido }],
    })

    expect((await chamar('DELETE', `/admin/equipe/${novo.corpo.id}`, undefined, d)).status).toBe(204)
    expect((await chamar('GET', '/admin/questoes', undefined, prof)).status).toBe(403)
    expect((await chamar('GET', '/eu', undefined, prof)).corpo.admin).toBe(false)
    expect((await chamar('DELETE', `/admin/equipe/${novo.corpo.id}`, undefined, d)).status).toBe(404)
  })

  it('só o dono gerencia a equipe', async () => {
    const d = await dono()
    expect((await chamar('GET', '/eu', undefined, d)).corpo).toMatchObject({ admin: true, dono: true })
    await chamar('POST', '/admin/equipe', { email: 'prof@x.test' }, d)
    for (const [cookie, status] of [[undefined, 401], [await entrar('aluno@x.test'), 403], [await entrar('prof@x.test'), 403]] as const) {
      expect((await chamar('GET', '/admin/equipe', undefined, cookie)).status).toBe(status)
      expect((await chamar('POST', '/admin/equipe', { email: 'outro@x.test' }, cookie)).status).toBe(status)
      expect((await chamar('DELETE', '/admin/equipe/1', undefined, cookie)).status).toBe(status)
    }
  })

  it('recusa e-mail inválido, repetido ou do próprio dono', async () => {
    const d = await dono()
    await chamar('POST', '/admin/equipe', { email: 'prof@x.test' }, d)
    for (const [email, status] of [['prof', 400], ['PROF@x.test', 409], ['admin@escola.test', 409]] as const)
      expect((await chamar('POST', '/admin/equipe', { email }, d)).status).toBe(status)
  })

  it('excluir a conta tira o acesso de admin e mantém as questões sem autor', async () => {
    const d = await dono()
    await chamar('POST', '/admin/equipe', { email: 'prof@x.test' }, d)
    const prof = await entrar('prof@x.test')
    await chamar('POST', '/admin/questoes', questao, prof)
    expect((await chamar('DELETE', '/eu', undefined, prof)).status).toBe(204)
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM administradores').first('n')).toBe(0)
    expect((await chamar('GET', '/admin/questoes', undefined, d)).corpo.questoes).toMatchObject([{ autor: null }])
  })
})
