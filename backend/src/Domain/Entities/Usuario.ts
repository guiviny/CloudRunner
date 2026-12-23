import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

export interface Usuario {
  id: string
  email: string
  apelido: string
}

export function validarApelido(apelido: string): string {
  const limpo = apelido.trim().replace(/\s+/g, ' ')
  if (!/^[\p{L}\p{N} _.-]{3,20}$/u.test(limpo))
    throw new ErroDeNegocio('invalido', 'O apelido deve ter de 3 a 20 letras, números, espaços, ponto, hífen ou sublinhado')
  return limpo
}

/** Apelido inicial sem dados pessoais; o aluno troca quando quiser. */
export function apelidoInicial(): string {
  return `Aluno-${crypto.randomUUID().slice(0, 8)}`
}
