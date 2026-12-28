import { describe, expect, it } from 'vitest'
import { app, chamar, entrar, env, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('admin', () => {
  const questao = {
    topico: 'Tecnologia e serviços em nuvem', enunciado: 'Qual?', explicacao: 'x',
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
    const lista = (await chamar('GET', '/admin/questoes?topico=Tecnologia e serviços em nuvem', undefined, admin)).corpo
    expect(lista).toMatchObject({ total: 1, pagina: 1, paginas: 1 })
    expect(lista.questoes[0]).toMatchObject({ id: novo, enunciado: 'Editada', explicacao: 'x', autor: (await chamar('GET', '/eu', undefined, admin)).corpo.apelido })
    expect((await chamar('PUT', `/admin/questoes/${id}`, questao, admin)).status).toBe(404)
    expect((await chamar('DELETE', `/admin/questoes/${novo}`, undefined, admin)).status).toBe(204)
    expect((await chamar('DELETE', `/admin/questoes/${novo}`, undefined, admin)).status).toBe(404)
    expect((await chamar('GET', '/topicos')).corpo.topicos).toEqual([])
    expect((await chamar('POST', '/admin/questoes', { ...questao, alternativas: [] }, admin)).status).toBe(400)
  })

  it('só aceita os tópicos da lista, ao criar, editar e importar', async () => {
    const [admin, aluno] = [await entrar('admin@escola.test'), await entrar('aluno@x.test')]
    expect((await chamar('GET', '/admin/questoes/topicos')).status).toBe(401)
    expect((await chamar('GET', '/admin/questoes/topicos', undefined, aluno)).status).toBe(403)
    const { topicos } = (await chamar('GET', '/admin/questoes/topicos', undefined, admin)).corpo
    expect(topicos).toHaveLength(4)

    const { id } = (await chamar('POST', '/admin/questoes', { ...questao, topico: ' tecnologia e servicos  em nuvem ' }, admin)).corpo
    const errada = { ...questao, enunciado: 'Outra?', topico: 'Computação' }
    const erro = 'o tópico "Computação" não existe'
    for (const [metodo, rota, corpo, detalhe] of [
      ['POST', '', errada, erro],
      ['PUT', `/${id}`, errada, erro],
      ['POST', '/importar', [errada], `questão 1: ${erro}`],
    ] as const) {
      const r = await chamar(metodo, `/admin/questoes${rota}`, corpo, admin)
      expect([r.status, r.corpo.erro.detalhes]).toEqual([400, [detalhe]])
    }
    // O aluno só vê os que têm questões, com o nome oficial e na ordem do guia
    await chamar('POST', '/admin/questoes', { ...questao, enunciado: 'Quanto?', topico: 'Faturamento, preços e suporte' }, admin)
    await chamar('POST', '/admin/questoes', { ...questao, enunciado: 'O quê?', topico: 'Conceitos de nuvem' }, admin)
    expect((await chamar('GET', '/topicos')).corpo.topicos).toEqual([
      { topico: 'Conceitos de nuvem', peso: 24, questoes: 1 },
      { topico: 'Tecnologia e serviços em nuvem', peso: 34, questoes: 1 },
      { topico: 'Faturamento, preços e suporte', peso: 12, questoes: 1 },
    ])
  })

  it('importa CSV: tudo ou nada', async () => {
    const admin = await entrar('admin@escola.test')
    const cab = 'topico;enunciado;alternativa_a;alternativa_b;corretas;explicacao\n'
    const bom = Array.from({ length: 500 }, (_, i) => `Conceitos de nuvem;"Pergunta; ${i}";certa;errada;a;porque`).join('\n')
    const ok = await importar(cab + bom, admin)
    expect([ok.status, await ok.json()]).toEqual([201, { importadas: 500 }])
    const ruim = await importar(cab + 'Conceitos de nuvem;ok;certa;errada;a;\n;sem tópico;certa;errada;a;', admin)
    expect(ruim.status).toBe(400)
    expect(((await ruim.json()) as any).erro.detalhes).toEqual(['questão 2: informe o tópico'])
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM questoes').first('n')).toBe(500)
    expect((await importar('x'.repeat(1024 * 1024 + 1), admin)).status).toBe(413)
  })

  it('importa JSON: tudo ou nada', async () => {
    const admin = await entrar('admin@escola.test')
    const enviar = (corpo: unknown) => chamar('POST', '/admin/questoes/importar', corpo, admin)
    expect(await enviar([questao, { ...questao, enunciado: 'Outra' }])).toMatchObject({ status: 201, corpo: { importadas: 2 } })

    const regra = await enviar([{ ...questao, enunciado: 'Nova' }, { ...questao, enunciado: 'Nova 2', topico: '' }])
    expect([regra.status, regra.corpo.erro.detalhes]).toEqual([400, ['questão 2: informe o tópico']])
    const formato = await enviar([questao, { ...questao, alternativas: [{ texto: 'certa' }] }])
    expect([formato.status, formato.corpo.erro.detalhes]).toEqual([400, [expect.stringMatching(/^questão 2: alternativas 1 correta: /)]])
    const objeto = await enviar(questao)
    expect([objeto.status, objeto.corpo.erro.detalhes]).toEqual([400, ['o arquivo deve ser uma lista de questões, entre [ e ]']])
    expect((await enviar([])).status).toBe(400)
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM questoes').first('n')).toBe(2)
  })

  it('recusa questões repetidas na importação', async () => {
    const admin = await entrar('admin@escola.test')
    const enviar = (...enunciados: string[]) =>
      chamar('POST', '/admin/questoes/importar', enunciados.map(enunciado => ({ ...questao, enunciado })), admin)
    expect((await enviar('Um?', 'Dois?')).status).toBe(201)

    const repetidas = await enviar('Nova?', ' UM? ', 'nova?')
    expect([repetidas.status, repetidas.corpo.erro.detalhes]).toEqual([
      400,
      ['questão 2: já está cadastrada', 'questão 3: repete a questão 1 do arquivo'],
    ])
    expect((await chamar('GET', '/admin/questoes', undefined, admin)).corpo.total).toBe(2)

    // Uma questão excluída pode voltar
    const { questoes } = (await chamar('GET', '/admin/questoes', undefined, admin)).corpo
    for (const { id } of questoes) await chamar('DELETE', `/admin/questoes/${id}`, undefined, admin)
    expect((await enviar('Um?')).status).toBe(201)
  })

  it('reconhece repetidas com maiúsculas acentuadas, inclusive depois de editar', async () => {
    const admin = await entrar('admin@escola.test')
    const enviar = (enunciado: string) => chamar('POST', '/admin/questoes/importar', [{ ...questao, enunciado }], admin)
    expect((await enviar('É possível?')).status).toBe(201)
    expect((await enviar('é POSSÍVEL?')).corpo.erro.detalhes).toEqual(['questão 1: já está cadastrada'])

    const [{ id }] = (await chamar('GET', '/admin/questoes', undefined, admin)).corpo.questoes
    await chamar('PUT', `/admin/questoes/${id}`, { ...questao, enunciado: 'Não é possível?' }, admin)
    expect((await enviar('NÃO É POSSÍVEL?')).status).toBe(400)
    expect((await enviar('é possível?')).status).toBe(201)
    // Cadastrar e editar continuam aceitando repetidas
    expect((await chamar('POST', '/admin/questoes', { ...questao, enunciado: 'É possível?' }, admin)).status).toBe(201)
  })

  it('importações simultâneas não duplicam questões, nem gravam só uma parte', async () => {
    const admin = await entrar('admin@escola.test')
    const enviar = (...enunciados: string[]) =>
      chamar('POST', '/admin/questoes/importar', enunciados.map(enunciado => ({ ...questao, enunciado })), admin)
    // Só a "Comum?" se repete: as próprias de cada arquivo recusado também não podem entrar
    const resultados = await Promise.all(Array.from({ length: 6 }, (_, i) => enviar(`Só da ${i}?`, 'Comum?')))
    const recusadas = resultados.filter(r => r.status !== 201)
    expect(recusadas).toHaveLength(5)
    for (const r of recusadas) expect([r.status, r.corpo.erro.detalhes]).toEqual([400, ['questão 2: já está cadastrada']])
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM questoes').first('n')).toBe(2)
  })

  it('CSV: aponta textos cortados e longos demais, sem gravar nada', async () => {
    const admin = await entrar('admin@escola.test')
    const linha = (enunciado: string, alternativa: string, explicacao: string) => `Conceitos de nuvem;${enunciado};${alternativa};errada;a;${explicacao}\n`
    const cab = 'topico;enunciado;alternativa_a;alternativa_b;corretas;explicacao\n'
    const enviar = async (csv: string) => ((await (await importar(cab + csv, admin)).json()) as any).erro?.detalhes
    const noLimite = linha('e'.repeat(5000), 'a'.repeat(1000), 'x'.repeat(5000))

    expect(await enviar(noLimite + linha('e'.repeat(5001), 'a'.repeat(1001), 'x'.repeat(5001)))).toEqual([
      'questão 2: o enunciado passa de 5000 caracteres; a explicação passa de 5000 caracteres; há alternativa com mais de 1000 caracteres',
    ])
    expect(await enviar(linha('Um?', 'certa', 'começo; e o resto') + linha('Dois?', 'certa', 'ok'))).toEqual([
      'questão 1: há mais campos que colunas; ponha entre aspas os textos que têm o separador',
    ])
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM questoes').first('n')).toBe(0)
    expect((await importar(cab + noLimite, admin)).status).toBe(201)
  })

  it('importa um arquivo de quase 1 MB só de enunciados', async () => {
    const admin = await entrar('admin@escola.test')
    const cab = 'topico;enunciado;alternativa_a;alternativa_b;corretas\n'
    const linhas = Array.from({ length: 205 }, (_, i) => `Conceitos de nuvem;${String(i).padEnd(4999, '"x')}.;certa;errada;a`)
    expect((await importar(cab + linhas.join('\n'), admin)).status).toBe(201)
  })
})
