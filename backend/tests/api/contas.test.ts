import { describe, expect, it, vi } from 'vitest'
import { app, chamar, entrar, env, fazerProva, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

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

  it('usa o nome do Google como apelido, sem repetir nem desfazer a escolha do aluno', async () => {
    const apelido = async (codigo: string) => (await chamar('GET', '/eu', undefined, await entrar(codigo))).corpo.apelido
    expect(await apelido('ana@x.test')).toMatch(/^Aluno-/)
    expect(await apelido('ana@x.test|Ana Souza Lima')).toBe('Ana L.')
    expect(await apelido('outra@x.test|Ana Lopes')).toMatch(/^Ana L\. \d{4}$/)

    await chamar('PATCH', '/eu', { apelido: 'Aninha' }, await entrar('ana@x.test'))
    expect(await apelido('ana@x.test|Ana Souza Lima')).toBe('Aninha')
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
    const r = await app.request('https://app.test/api/auth/google/retorno?state=x&code=ana@x.test', { headers: { cookie: 'login=y.z' } }, { ...env, URL_DO_SITE: undefined })
    expect([r.status, r.headers.get('location')]).toEqual([302, '/?login=falhou'])
    expect(r.headers.getSetCookie().join()).not.toContain('sessao=')
  })

  it('depois do login, volta para o endereço do site', async () => {
    const voltar = async (site?: string) => {
      const r = await app.request(
        'https://app.test/api/auth/google/retorno?state=e',
        { headers: { cookie: 'login=e.v' } },
        { ...env, URL_DO_SITE: site },
      )
      return r.headers.get('location')
    }
    expect(await voltar()).toBe('/?login=cancelado')
    expect(await voltar('http://localhost:5173')).toBe('http://localhost:5173/?login=cancelado')
  })

  it('se o login falhar, volta ao site em vez de mostrar o erro cru', async () => {
    const cheio = { limit: async () => ({ success: false }) } as unknown as RateLimit
    const abrir = async (caminho: string, ambiente: object) => {
      const r = await app.request(`https://app.test/api/auth/google${caminho}`, { headers: { 'cf-connecting-ip': '203.0.113.7' } }, { ...env, ...ambiente })
      return [r.status, r.headers.get('location')]
    }
    for (const caminho of ['', '/retorno'])
      expect(await abrir(caminho, { LIMITE_DE_PEDIDOS: cheio, URL_DO_SITE: 'http://localhost:5173' })).toEqual([302, 'http://localhost:5173/?login=limite'])
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    expect(await abrir('', { GOOGLE_CLIENT_ID: '', URL_DO_SITE: undefined })).toEqual([302, '/?login=falhou'])
  })

  it('fala com o Google usando PKCE e exige e-mail verificado', async () => {
    let verificado = true
    let trocado: URLSearchParams | undefined
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        trocado = init.body as URLSearchParams
        return Response.json({ access_token: 't' })
      }
      return Response.json({ sub: '1', email: 'admin@escola.test', email_verified: verificado, name: 'Rita Alves' })
    })
    const tentar = async () => {
      const inicio = await app.request('https://app.test/api/auth/google', {}, env)
      const destino = new URL(inicio.headers.get('location')!)
      expect(destino.searchParams.get('redirect_uri')).toBe('https://app.test/api/auth/google/retorno')
      expect(inicio.headers.getSetCookie()[0]).toMatch(/HttpOnly.*Secure|Secure.*HttpOnly/)
      const r = await app.request(
        `https://app.test/api/auth/google/retorno?code=c&state=${destino.searchParams.get('state')}`,
        { headers: { cookie: inicio.headers.getSetCookie()[0]!.split(';')[0]! } }, { ...env, URL_DO_SITE: undefined },
      )
      return { r, desafio: destino.searchParams.get('code_challenge') }
    }
    const { r, desafio } = await tentar()
    expect(r.status).toBe(302)
    expect(await env.DB.prepare('SELECT apelido FROM usuarios').first('apelido')).toBe('Rita A.')
    expect(r.headers.getSetCookie().join()).toContain('sessao=')
    const resumo = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(trocado!.get('code_verifier')!)))
    expect(desafio).toBe(btoa(String.fromCharCode(...resumo)).replaceAll('+', '-').replaceAll('/', '_').replace('=', ''))
    verificado = false
    const recusado = (await tentar()).r
    expect(recusado.headers.get('location')).toBe('/?login=falhou')
    expect(recusado.headers.getSetCookie().join()).not.toContain('sessao=')
  })
})
