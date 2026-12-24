import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { UsaAdministradores, UsaDonos } from './portas'

// Donos vêm da configuração e gerenciam a equipe; admins vêm do banco e só cuidam das questões.
// Como o dono não está no banco, ninguém consegue removê-lo pelo painel.

export const ehDono = ({ donos }: UsaDonos, email: string) => donos.includes(email)

/** O dono também é admin. */
export const ehAdmin = async (deps: UsaDonos & UsaAdministradores, email: string) =>
  ehDono(deps, email) || deps.administradores.existe(email)

export const listarEquipe = async ({ donos, administradores }: UsaDonos & UsaAdministradores) => ({
  donos,
  admins: await administradores.listar(),
})

export async function adicionarAdmin(deps: UsaDonos & UsaAdministradores, email: string) {
  const novo = ehDono(deps, email) ? null : await deps.administradores.salvar(email)
  if (!novo) throw new ErroDeNegocio('conflito', 'Esta pessoa já faz parte da equipe')
  return novo
}

export async function removerAdmin({ administradores }: UsaAdministradores, id: number) {
  if (!(await administradores.remover(id))) throw new ErroDeNegocio('nao_encontrado', 'Admin não encontrado')
}
