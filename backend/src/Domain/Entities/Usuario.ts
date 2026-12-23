import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

const FORMATO = /^[\p{L}\p{N} _.-]{3,20}$/u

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
    if (!FORMATO.test(limpo))
      throw new ErroDeNegocio('invalido', 'O apelido deve ter de 3 a 20 letras, números, espaços, ponto, hífen ou sublinhado')
    this.#apelido = limpo
  }

  /** Ainda usa o apelido de gerarApelido. */
  get temApelidoProvisorio(): boolean {
    return /^Aluno-[0-9a-f]{8}$/.test(this.#apelido)
  }

  /**
   * "Maria Souza Lima" vira "Maria L." ou, se já existir, "Maria L. 4821".
   * O sobrenome vai abreviado porque o ranking é público.
   */
  static sugerirApelidos(nome: string): string[] {
    const partes = nome.normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').split(/\s+/).filter(Boolean)
    if (!partes.length) return []
    const primeiro = [...partes[0]!].slice(0, 12).join('')
    const curto = partes.length > 1 ? `${primeiro} ${[...partes.at(-1)!][0]!.toUpperCase()}.` : primeiro
    const numero = () => 1000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 9000)
    return [curto, `${curto} ${numero()}`, `${curto} ${numero()}`].filter(a => FORMATO.test(a))
  }

  /** Apelido provisório, até o login trocar pelo nome. */
  static gerarApelido(): string {
    return `Aluno-${crypto.randomUUID().slice(0, 8)}`
  }
}
