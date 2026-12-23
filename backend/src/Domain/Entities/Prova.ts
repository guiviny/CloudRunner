import { MAXIMO_QUESTOES, MS_POR_QUESTAO } from '#Domain/Constants/RegrasDaProva'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

export interface Prova {
  id: string
  usuarioId: string | null
  questoes: number[]
  iniciadaEm: number
  expiraEm: number
  finalizadaEm: number | null
}

export function validarQuantidade(quantidade: number): void {
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > MAXIMO_QUESTOES)
    throw new ErroDeNegocio('invalido', `Escolha entre 1 e ${MAXIMO_QUESTOES} questões`)
}

export function iniciarProva(usuarioId: string | null, questoes: number[], agora: number): Prova {
  return {
    id: crypto.randomUUID(),
    usuarioId,
    questoes,
    iniciadaEm: agora,
    expiraEm: agora + Math.ceil(questoes.length * MS_POR_QUESTAO),
    finalizadaEm: null,
  }
}
