import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

export class Usuario {
  #apelido: string

  constructor(
    readonly id: string,
    readonly email: string,
    apelido: string,
  ) {
    this.#apelido = apelido
  }

  get apelido(): string {
    return this.#apelido
  }

  mudarApelido(novo: string): void {
    const limpo = novo.trim().replace(/\s+/g, ' ')
    if (!/^[\p{L}\p{N} _.-]{3,20}$/u.test(limpo))
      throw new ErroDeNegocio('invalido', 'O apelido deve ter de 3 a 20 letras, números, espaços, ponto, hífen ou sublinhado')
    this.#apelido = limpo
  }

  /** Apelido inicial sem dados pessoais; o aluno troca quando quiser. */
  static gerarApelido(): string {
    return `Aluno-${crypto.randomUUID().slice(0, 8)}`
  }
}
