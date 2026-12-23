import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from '../src/index'
import { app, chamar, entrar, env, fazerProva, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()
afterEach(() => vi.unstubAllGlobals())

describe('estudo', () => {
  it('distribui o sorteio entre os tópicos, sem repetir e sem gabarito', async () => {
    await semear({ EC2: 30, S3: 30, IAM: 2 })
    const r = await chamar('GET', '/estudo/questoes?quantidade=12')
    const conta: Record<string, number> = {}
    for (const q of r.corpo.questoes) conta[q.topico] = (conta[q.topico] ?? 0) + 1
    expect(conta).toEqual({ EC2: 5, S3: 5, IAM: 2 })
    expect(new Set(r.corpo.questoes.map((q: any) => q.id)).size).toBe(12)
    expect(r.texto).not.toContain('corretas"')
    expect(r.texto).not.toContain('explicacao')
  })

  it('filtra por um ou mais tópicos', async () => {
    await semear({ EC2: 3, S3: 3, IAM: 3 })
    const topicos = async (f: string) =>
      [...new Set((await chamar('GET', `/estudo/questoes?quantidade=9${f}`)).corpo.questoes.map((q: any) => q.topico))].sort()
    expect(await topicos('&topico=S3')).toEqual(['S3'])
    expect(await topicos('&topico=S3&topico=IAM')).toEqual(['IAM', 'S3'])
    expect((await chamar('GET', '/topicos')).corpo.topicos).toContainEqual({ topico: 'EC2', questoes: 3 })
  })

  it('corrige na hora e explica', async () => {
    await semear({ S3: 1 })
    const [q] = (await chamar('GET', '/estudo/questoes?quantidade=1')).corpo.questoes
    const [certa] = respostas([q])
    expect((await chamar('POST', '/estudo/respostas', certa)).corpo).toEqual({
      acertou: true, corretas: certa!.alternativas, explicacao: 'porque sim',
    })
    expect((await chamar('POST', '/estudo/respostas', { questaoId: q.id, alternativas: [] })).corpo.acertou).toBe(false)
    expect((await chamar('POST', '/estudo/respostas', { questaoId: 999, alternativas: [] })).status).toBe(404)
  })

  it('recusa quantidade inválida', async () => {
    for (const n of ['0', '66', '1.5', 'x', '']) expect((await chamar('GET', `/estudo/questoes?quantidade=${n}`)).status).toBe(400)
  })
})

describe('prova', () => {
  it('não envia gabarito no início, corrige no fim e só aceita um envio', async () => {
    await semear({ S3: 12 })
    const inicio = await chamar('POST', '/provas', { quantidade: 10 })
    expect(inicio.status).toBe(201)
    expect(inicio.texto).not.toContain('corretas"')
    expect(inicio.texto).not.toContain('explicacao')

    const corpo = { respostas: respostas(inicio.corpo.questoes, 7) }
    const envios = await Promise.all([1, 2].map(() => chamar('POST', `/provas/${inicio.corpo.id}/finalizar`, corpo)))
    expect(envios.map(e => e.status).sort()).toEqual([200, 409])
    const ok = envios.find(e => e.status === 200)!.corpo
    expect(ok).toMatchObject({ acertos: 7, total: 10, pontos: 70, valeRanking: false })
    expect(ok.questoes[0].explicacao).toBe('porque sim')
  })

  it('corrige pela versão que o aluno viu, mesmo se o admin editar ou excluir no meio', async () => {
    const [id1, id2] = await semear({ S3: 2 })
    const admin = await entrar('admin@escola.test')
    const prova = (await chamar('POST', '/provas', { quantidade: 2 })).corpo
    const nova = { topico: 'S3', enunciado: 'nova', alternativas: [{ texto: 'x', correta: true }, { texto: 'y', correta: false }] }
    expect((await chamar('PUT', `/admin/questoes/${id1}`, nova, admin)).status).toBe(200)
    expect((await chamar('DELETE', `/admin/questoes/${id2}`, undefined, admin)).status).toBe(204)
    const r = await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes) })
    expect(r.corpo.acertos).toBe(2)
  })

  it('não deixa finalizar a prova de outra pessoa', async () => {
    await semear({ S3: 10 })
    const ana = await entrar('ana@x.test')
    const bia = await entrar('bia@x.test')
    const prova = (await chamar('POST', '/provas', { quantidade: 10 }, ana)).corpo
    for (const cookie of [bia, undefined])
      expect((await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [] }, cookie)).status).toBe(404)
    expect((await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [] }, ana)).status).toBe(200)
  })

  it('avisa quando não há questões', async () => {
    expect((await chamar('POST', '/provas', { quantidade: 5 })).status).toBe(404)
  })
})

describe('ranking', () => {
  it('soma só a melhor prova de cada dia e não expõe e-mail', async () => {
    await semear({ S3: 20 })
    const ana = await entrar('ana@x.test')
    const bia = await entrar('bia@x.test')
    await chamar('PATCH', '/eu', { apelido: 'Ana' }, ana)
    await chamar('PATCH', '/eu', { apelido: 'Bia' }, bia)

    await fazerProva(ana, 10, 6)
    await env.DB.prepare('UPDATE provas SET finalizada_em = finalizada_em - 86400000').run() // ontem
    await fazerProva(ana, 10, 5)
    await fazerProva(ana, 10, 3) // pior que a de hoje: não soma
    await fazerProva(ana, 9, 9) // curta: não vale
    await fazerProva(bia, 10, 9)
    await fazerProva(undefined, 10, 10) // sem login: não vale

    const r = await chamar('GET', '/ranking')
    expect(r.corpo.ranking).toEqual([
      { posicao: 1, apelido: 'Ana', pontos: 110 },
      { posicao: 2, apelido: 'Bia', pontos: 90 },
    ])
    expect(r.texto).not.toContain('@')
    expect((await chamar('GET', '/eu/provas', undefined, ana)).corpo.provas).toHaveLength(4)
  })
})

describe('conta', () => {
  it('entra, muda apelido, sai e a sessão deixa de valer', async () => {
    const ana = await entrar('ana@x.test')
    const eu = await chamar('GET', '/eu', undefined, ana)
    expect(eu.corpo).toMatchObject({ email: 'ana@x.test', admin: false })
    expect(eu.corpo.apelido).toMatch(/^Aluno-/)

    await chamar('PATCH', '/eu', { apelido: 'Ana' }, ana)
    const bia = await entrar('bia@x.test')
    expect((await chamar('PATCH', '/eu', { apelido: 'aNA' }, bia)).status).toBe(409)

    expect((await chamar('POST', '/auth/sair', undefined, ana)).status).toBe(204)
    expect((await chamar('GET', '/eu', undefined, ana)).status).toBe(401)
    expect((await chamar('GET', '/eu', undefined, await entrar('ana@x.test'))).corpo.apelido).toBe('Ana')
  })

  it('sessão expira e o token não fica legível no banco', async () => {
    const ana = await entrar('ana@x.test')
    const linha = await env.DB.prepare('SELECT token_hash FROM sessoes').first<{ token_hash: string }>()
    expect(ana).not.toContain(linha!.token_hash)
    await env.DB.prepare('UPDATE sessoes SET expira_em = 1').run()
    expect((await chamar('GET', '/eu', undefined, ana)).status).toBe(401)
  })

  it('excluir a conta apaga sessões e provas', async () => {
    await semear({ S3: 10 })
    const ana = await entrar('ana@x.test')
    await fazerProva(ana, 10, 10)
    expect((await chamar('DELETE', '/eu', undefined, ana)).status).toBe(204)
    for (const t of ['usuarios', 'sessoes', 'provas'])
      expect(await env.DB.prepare(`SELECT COUNT(*) n FROM ${t}`).first('n')).toBe(0)
  })

  it('recusa retorno de login com estado que não é deste navegador', async () => {
    const r = await app.request('https://app.test/api/auth/google/retorno?state=x&code=ana@x.test', { headers: { cookie: 'login=y.z' } }, env)
    expect(r.status).toBe(401)
    expect(r.headers.getSetCookie().join()).not.toContain('sessao=')
  })

  it('fala com o Google usando PKCE e exige e-mail verificado', async () => {
    let verificado = true
    let trocado: URLSearchParams | undefined
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        trocado = init.body as URLSearchParams
        return Response.json({ access_token: 't' })
      }
      return Response.json({ sub: '1', email: 'admin@escola.test', email_verified: verificado })
    })
    const tentar = async () => {
      const inicio = await worker.request('https://app.test/api/auth/google', {}, env)
      const destino = new URL(inicio.headers.get('location')!)
      expect(destino.searchParams.get('redirect_uri')).toBe('https://app.test/api/auth/google/retorno')
      expect(inicio.headers.getSetCookie()[0]).toMatch(/HttpOnly.*Secure|Secure.*HttpOnly/)
      const r = await worker.request(
        `https://app.test/api/auth/google/retorno?code=c&state=${destino.searchParams.get('state')}`,
        { headers: { cookie: inicio.headers.getSetCookie()[0]!.split(';')[0]! } }, env,
      )
      return { r, desafio: destino.searchParams.get('code_challenge') }
    }
    const { r, desafio } = await tentar()
    expect(r.status).toBe(302)
    expect(r.headers.getSetCookie().join()).toContain('sessao=')
    const resumo = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(trocado!.get('code_verifier')!)))
    expect(desafio).toBe(btoa(String.fromCharCode(...resumo)).replaceAll('+', '-').replaceAll('/', '_').replace('=', ''))
    verificado = false
    expect((await tentar()).r.status).toBe(401)
  })
})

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
    expect(lista.questoes[0]).toMatchObject({ id: novo, enunciado: 'Editada', explicacao: 'x' })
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

it('bloqueia formulário vindo de outro site e responde erros em JSON', async () => {
  const r = await app.request('https://app.test/api/auth/sair', {
    method: 'POST', headers: { origin: 'https://mau.test', 'content-type': 'text/plain' }, body: 'x',
  }, env)
  expect(r.status).toBe(403)
  expect((await chamar('GET', '/nada')).corpo.erro.codigo).toBe('nao_encontrado')
})
