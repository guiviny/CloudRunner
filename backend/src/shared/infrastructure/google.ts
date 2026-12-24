import type { ProvedorDeLogin } from '../application/portas'
import { ErroDeNegocio } from '../domain/erros'

export const loginGoogle = (clientId: string, clientSecret: string): ProvedorDeLogin => ({
  urlDeLogin({ estado, desafio, retorno }) {
    if (!clientId || !clientSecret) throw new Error('Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET')
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: clientId,
      redirect_uri: retorno,
      response_type: 'code',
      scope: 'openid email profile',
      state: estado,
      code_challenge: desafio,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    })}`
  },

  async buscarPerfil({ codigo, verificador, retorno }) {
    const troca = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: codigo,
        code_verifier: verificador,
        redirect_uri: retorno,
        grant_type: 'authorization_code',
      }),
    })
    if (!troca.ok) throw new ErroDeNegocio('nao_autenticado', 'O Google recusou o login. Tente novamente')
    const { access_token } = await troca.json<{ access_token: string }>()

    const resposta = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { authorization: `Bearer ${access_token}` },
    })
    if (!resposta.ok) throw new ErroDeNegocio('nao_autenticado', 'Não foi possível obter sua conta do Google')
    const perfil = await resposta.json<{ sub: string; email?: string; email_verified?: boolean; name?: string }>()
    // O e-mail define quem é admin, então precisa ser verificado
    if (!perfil.email || perfil.email_verified !== true)
      throw new ErroDeNegocio('nao_autenticado', 'Sua conta do Google precisa ter um e-mail verificado')
    return { googleId: perfil.sub, email: perfil.email, nome: perfil.name }
  },
})
