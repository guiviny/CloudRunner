import type { UsaUsuarios } from '../../../shared/application/portas'
import { validarApelido } from '../../../shared/domain/apelido'
import { ErroDeNegocio } from '../../../shared/domain/erros'

export async function mudarApelido({ usuarios }: UsaUsuarios, usuarioId: string, novo: string): Promise<string> {
  const apelido = validarApelido(novo)
  if (!(await usuarios.salvarApelido(usuarioId, apelido)))
    throw new ErroDeNegocio('conflito', 'Este apelido já está em uso')
  return apelido
}

export const excluirConta = ({ usuarios }: UsaUsuarios, usuarioId: string) => usuarios.excluir(usuarioId)
