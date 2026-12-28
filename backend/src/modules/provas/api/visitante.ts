import type { Context } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { opcoesDoCookie } from '../../../shared/api/cookies'
import { ErroDeNegocio } from '../../../shared/domain/erros'
import { LIMITE_DE_VISITANTE } from '../domain/prova'

const COOKIE = 'provas_sem_login'
const { maximo, janelaMs } = LIMITE_DE_VISITANTE

/**
 * Conta as provas do visitante em um cookie, com a hora de início de cada uma. Por rede, uma sala de aula dividiria o
 * limite. Apagar o cookie ou abrir uma janela anônima zera a conta: é um convite a entrar, não uma barreira.
 */
export function contarProvaDeVisitante(c: Context) {
  const agora = Date.now()
  const recentes = (getCookie(c, COOKIE) ?? '')
    .split('.')
    .map(n => parseInt(n, 36))
    .filter(inicio => inicio > agora - janelaMs && inicio <= agora)
  if (recentes.length >= maximo)
    throw new ErroDeNegocio('muitos_pedidos', `Sem login, são até ${maximo} provas a cada 24 horas. Entre com sua conta Google para fazer mais`)
  /** Chame só depois de iniciar: se a prova falhar, ela não conta. */
  return () =>
    setCookie(c, COOKIE, [...recentes, agora].map(n => n.toString(36)).join('.'), {
      ...opcoesDoCookie(c), path: '/api/provas', maxAge: janelaMs / 1000,
    })
}
