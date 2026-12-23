import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import type { Ambiente } from '#Api/Common/Ambiente'
import { lerSessao } from '#Api/Common/CookieDeSessao'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

const usuarioAtual = async (c: Context<Ambiente>) => {
  const token = lerSessao(c)
  return token ? c.var.servicos.contas.usuarioDaSessao(token) : null
}

export const loginOpcional = createMiddleware<Ambiente>(async (c, next) => {
  c.set('usuario', await usuarioAtual(c))
  await next()
})

export const exigirLogin = createMiddleware<Ambiente>(async (c, next) => {
  const usuario = await usuarioAtual(c)
  if (!usuario) throw new ErroDeNegocio('nao_autenticado', 'Entre na sua conta para continuar')
  c.set('usuario', usuario)
  await next()
})

/** Use depois de exigirLogin. */
export const exigirAdmin = createMiddleware<Ambiente>(async (c, next) => {
  if (!c.var.usuario || !(await c.var.servicos.equipe.ehAdmin(c.var.usuario)))
    throw new ErroDeNegocio('proibido', 'Acesso restrito a administradores')
  await next()
})

/** Use depois de exigirLogin. */
export const exigirDono = createMiddleware<Ambiente>(async (c, next) => {
  if (!c.var.usuario || !c.var.servicos.equipe.ehDono(c.var.usuario))
    throw new ErroDeNegocio('proibido', 'Só o dono pode gerenciar a equipe')
  await next()
})
