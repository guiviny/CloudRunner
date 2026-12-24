import { ErroDeNegocio } from '../../../shared/domain/erros'

export const MAXIMO_DE_QUESTOES = 65

export function validarQuantidade(quantidade: number): void {
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > MAXIMO_DE_QUESTOES)
    throw new ErroDeNegocio('invalido', `Escolha entre 1 e ${MAXIMO_DE_QUESTOES} questões`)
}
