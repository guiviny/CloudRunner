import { exigir } from '../../../shared/api/autenticacao'
import { ErroDeNegocio } from '../../../shared/domain/erros'
import { ehAdmin, ehDono } from '../application/equipe'

export const exigirAdmin = exigir(async (deps, { email }) => {
  if (!(await ehAdmin(deps, email))) throw new ErroDeNegocio('proibido', 'Acesso restrito a administradores')
})

export const exigirDono = exigir((deps, { email }) => {
  if (!ehDono(deps, email)) throw new ErroDeNegocio('proibido', 'Só o dono pode gerenciar a equipe')
})
