import { createMiddleware } from 'hono/factory'
import { ErroDeNegocio } from '../domain/erros'
import type { Usuario } from '../domain/usuario'
import type { Ambiente } from './ambiente'

/** Barra parte dos excessos sem consultar o banco. É aproximado: a Cloudflare deixa passar mais do que o configurado. */
export async function respeitarLimite(limite: RateLimit, chave: string) {
  const { success } = await limite.limit({ key: chave })
  if (!success) throw new ErroDeNegocio('muitos_pedidos', 'Muitos pedidos em pouco tempo. Espere um pouco e tente de novo')
}

/** Vale com ou sem login: se poupasse quem tem cookie, bastaria mandar um falso. */
const porRede = (limite: 'LIMITE_DE_PEDIDOS' | 'LIMITE_DE_SORTEIOS') =>
  createMiddleware<Ambiente>(async (c, next) => {
    const ip = c.req.header('cf-connecting-ip')
    // Só a Cloudflare manda o cabeçalho: sem ele, é o ambiente local ou um teste
    if (ip) await respeitarLimite(c.env[limite], rede(ip))
    await next()
  })

export const limitarPorRede = porRede('LIMITE_DE_PEDIDOS')
/** Use antes do login, para o pedido recusado não consultar o banco. */
export const limitarSorteios = porRede('LIMITE_DE_SORTEIOS')

/** Use depois de exigirLogin: conta por aluno. */
export const limitarGravacoes = createMiddleware<{ Bindings: Ambiente['Bindings']; Variables: { usuario: Usuario } }>(
  async (c, next) => {
    await respeitarLimite(c.env.LIMITE_DE_GRAVACOES, c.var.usuario.id)
    await next()
  },
)

/** Em IPv6, uma só pessoa costuma ter um bloco /64 inteiro: conta o bloco, não o endereço. */
export function rede(ip: string): string {
  if (!ip.includes(':')) return ip
  const [inicio, fim] = ip.toLowerCase().split('::') as [string, string?]
  const antes = inicio ? inicio.split(':') : []
  const depois = fim ? fim.split(':') : []
  const zeros = fim === undefined ? [] : Array<string>(Math.max(0, 8 - antes.length - depois.length)).fill('0')
  return [...antes, ...zeros, ...depois].slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':')
}
