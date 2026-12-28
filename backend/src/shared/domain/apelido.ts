import { ErroDeNegocio } from './erros'

const FORMATO = /^[\p{L}\p{N} _.-]{3,20}$/u

/** Nome público do aluno. Se existe, é válido. */
export class Apelido {
  readonly valor: string

  /** Remove espaços sobrando e confere o formato. */
  constructor(texto: string) {
    this.valor = texto.trim().replace(/\s+/g, ' ')
    if (!FORMATO.test(this.valor))
      throw new ErroDeNegocio('invalido', 'O apelido deve ter de 3 a 20 letras, números, espaços, ponto, hífen ou sublinhado')
  }

  /** Usado até o login trocar pelo nome. */
  static provisorio(): Apelido {
    return new Apelido(`Aluno-${crypto.randomUUID().slice(0, 8)}`)
  }

  static ehProvisorio(texto: string): boolean {
    return /^Aluno-[0-9a-f]{8}$/.test(texto)
  }

  /**
   * "Maria Souza Lima" vira "Maria L." ou, se já existir, "Maria L. 4821".
   * O sobrenome vai abreviado porque o ranking é público.
   */
  static sugerir(nome: string): Apelido[] {
    const partes = nome.normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').split(/\s+/).filter(Boolean)
    if (!partes.length) return []
    const primeiro = [...partes[0]!].slice(0, 12).join('')
    const curto = partes.length > 1 ? `${primeiro} ${[...partes.at(-1)!][0]!.toUpperCase()}.` : primeiro
    const numero = () => 1000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 9000)
    return [curto, `${curto} ${numero()}`, `${curto} ${numero()}`].filter(a => FORMATO.test(a)).map(a => new Apelido(a))
  }
}
