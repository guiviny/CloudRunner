import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { type CodigoErro, ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

const STATUS = {
  invalido: 400,
  nao_autenticado: 401,
  proibido: 403,
  nao_encontrado: 404,
  conflito: 409,
} as const satisfies Record<CodigoErro, number>

export const erro = (codigo: string, mensagem: string, detalhes?: string[]) => ({ erro: { codigo, mensagem, detalhes } })

export const rotaNaoEncontrada = (c: Context) => c.json(erro('nao_encontrado', 'Rota não encontrada'), 404)

export function tratarErro(e: Error, c: Context) {
  if (e instanceof ErroDeNegocio) return c.json(erro(e.codigo, e.message, e.detalhes), STATUS[e.codigo])
  if (e instanceof HTTPException) return c.json(erro('requisicao', e.message || 'Requisição recusada'), e.status)
  console.error(e)
  return c.json(erro('interno', 'Erro interno. Tente novamente'), 500)
}
