import { describe, expect, it } from 'vitest'
import { app, chamar, entrar, env, usarBancoLimpo } from '../Common/Ajuda'

usarBancoLimpo()

describe('admin', () => {
  const questao = {
    topico: 'S3', enunciado: 'Qual?', explicacao: 'x',
    alternativas: [{ texto: 'certa', correta: true }, { texto: 'errada', correta: false }],
  }
  const importar = (csv: string, cookie: string) =>
    app.request('https://app.test/api/admin/questoes/importar', { method: 'POST', headers: { cookie, 'content-type': 'text/csv' }, body: csv }, env)

  it('barra visitante e aluno em todas as rotas', async () => {
    const aluno = await entrar('aluno@x.test')
    for (const [m, r] of [['GET', ''], ['POST', ''], ['POST', '/importar'], ['PUT', '/1'], ['DELETE', '/1']] as const) {
      const corpo = m === 'POST' || m === 'PUT' ? questao : undefined
      expect((await chamar(m, `/admin/questoes${r}`, corpo)).status).toBe(401)
      expect((await chamar(m, `/admin/questoes${r}`, corpo, aluno)).status).toBe(403)
    }
  })

  it('cria, lista, edita e exclui', async () => {
    const admin = await entrar('admin@escola.test')
    const { id } = (await chamar('POST', '/admin/questoes', questao, admin)).corpo
    const novo = (await chamar('PUT', `/admin/questoes/${id}`, { ...questao, enunciado: 'Editada' }, admin)).corpo.id
    const lista = (await chamar('GET', '/admin/questoes?topico=S3', undefined, admin)).corpo
    expect(lista).toMatchObject({ total: 1, pagina: 1, paginas: 1 })
    expect(lista.questoes[0]).toMatchObject({ id: novo, enunciado: 'Editada', explicacao: 'x', autor: (await chamar('GET', '/eu', undefined, admin)).corpo.apelido })
    expect((await chamar('PUT', `/admin/questoes/${id}`, questao, admin)).status).toBe(404)
    expect((await chamar('DELETE', `/admin/questoes/${novo}`, undefined, admin)).status).toBe(204)
    expect((await chamar('DELETE', `/admin/questoes/${novo}`, undefined, admin)).status).toBe(404)
    expect((await chamar('GET', '/topicos')).corpo.topicos).toEqual([])
    expect((await chamar('POST', '/admin/questoes', { ...questao, alternativas: [] }, admin)).status).toBe(400)
  })

  it('importa CSV: tudo ou nada', async () => {
    const admin = await entrar('admin@escola.test')
    const cab = 'topico;enunciado;alternativa_a;alternativa_b;corretas;explicacao\n'
    const bom = Array.from({ length: 500 }, (_, i) => `S3;"Pergunta; ${i}";certa;errada;a;porque`).join('\n')
    const ok = await importar(cab + bom, admin)
    expect([ok.status, await ok.json()]).toEqual([201, { importadas: 500 }])
    const ruim = await importar(cab + 'S3;ok;certa;errada;a;\n;sem tópico;certa;errada;a;', admin)
    expect(ruim.status).toBe(400)
    expect(((await ruim.json()) as any).erro.detalhes).toEqual(['questão 2: informe o tópico'])
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM questoes').first('n')).toBe(500)
    expect((await importar('x'.repeat(1024 * 1024 + 1), admin)).status).toBe(413)
  })
})
