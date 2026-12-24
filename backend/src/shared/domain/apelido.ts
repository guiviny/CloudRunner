import { ErroDeNegocio } from './erros'

const FORMATO = /^[\p{L}\p{N} _.-]{3,20}$/u

/** Remove espaços sobrando e confere o formato. */
export function validarApelido(apelido: string): string {
  const limpo = apelido.trim().replace(/\s+/g, ' ')
  if (!FORMATO.test(limpo))
    throw new ErroDeNegocio('invalido', 'O apelido deve ter de 3 a 20 letras, números, espaços, ponto, hífen ou sublinhado')
  return limpo
}

/** Usado até o login trocar pelo nome. */
export const gerarApelidoProvisorio = () => `Aluno-${crypto.randomUUID().slice(0, 8)}`

export const ehProvisorio = (apelido: string) => /^Aluno-[0-9a-f]{8}$/.test(apelido)

/**
 * "Maria Souza Lima" vira "Maria L." ou, se já existir, "Maria L. 4821".
 * O sobrenome vai abreviado porque o ranking é público.
 */
export function sugerirApelidos(nome: string): string[] {
  const partes = nome.normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').split(/\s+/).filter(Boolean)
  if (!partes.length) return []
  const primeiro = [...partes[0]!].slice(0, 12).join('')
  const curto = partes.length > 1 ? `${primeiro} ${[...partes.at(-1)!][0]!.toUpperCase()}.` : primeiro
  const numero = () => 1000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 9000)
  return [curto, `${curto} ${numero()}`, `${curto} ${numero()}`].filter(a => FORMATO.test(a))
}
