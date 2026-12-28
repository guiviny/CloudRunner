import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { type CodigoDoErro, ErroDeNegocio } from '../domain/erros'

const STATUS = {
  invalido: 400,
  nao_autenticado: 401,
  proibido: 403,
  nao_encontrado: 404,
  conflito: 409,
  muitos_pedidos: 429,
} as const satisfies Record<CodigoDoErro, number>

export const corpoDoErro = (codigo: string, mensagem: string, detalhes?: string[]) => ({
  erro: { codigo, mensagem, detalhes },
})

export const rotaNaoEncontrada = (c: Context) => c.json(corpoDoErro('nao_encontrado', 'Rota não encontrada'), 404)

export function tratarErro(e: Error, c: Context) {
  if (e instanceof ErroDeNegocio) return c.json(corpoDoErro(e.codigo, e.message, e.detalhes), STATUS[e.codigo])
  if (e instanceof HTTPException) return c.json(corpoDoErro('requisicao', e.message || 'Requisição recusada'), e.status)
  console.error(e)
  return c.json(corpoDoErro('interno', 'Erro interno. Tente novamente'), 500)
}
