import { exigir } from '../../../shared/api/autenticacao'
import { ErroDeNegocio } from '../../../shared/domain/erros'

export const exigirAdmin = exigir(async ({ equipe }, { email }) => {
  if (!(await equipe.ehAdmin(email))) throw new ErroDeNegocio('proibido', 'Acesso restrito a administradores')
})

export const exigirDono = exigir(({ equipe }, { email }) => {
  if (!equipe.ehDono(email)) throw new ErroDeNegocio('proibido', 'Só o dono pode gerenciar a equipe')
})
