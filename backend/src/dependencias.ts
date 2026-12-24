import type { Env } from './env'
import type { UsaAdministradores, UsaDonos } from './modules/equipe/application/portas'
import { administradoresD1 } from './modules/equipe/infrastructure/administradores-d1'
import type { UsaProvas } from './modules/provas/application/portas'
import { provasD1 } from './modules/provas/infrastructure/provas-d1'
import type { UsaQuestoes } from './modules/questoes/application/portas'
import { questoesD1 } from './modules/questoes/infrastructure/questoes-d1'
import type { UsaRanking } from './modules/ranking/application/portas'
import { rankingD1 } from './modules/ranking/infrastructure/ranking-d1'
import type { UsaLogin, UsaSessoes, UsaUsuarios } from './shared/application/portas'
import { loginGoogle } from './shared/infrastructure/google'
import { sessoesD1 } from './shared/infrastructure/sessoes-d1'
import { usuariosD1 } from './shared/infrastructure/usuarios-d1'

/** Tudo o que os módulos usam do mundo externo. */
export interface Dependencias
  extends UsaQuestoes, UsaProvas, UsaRanking, UsaDonos, UsaAdministradores, UsaUsuarios, UsaSessoes, UsaLogin {}

/** Liga os casos de uso ao D1 e ao Google. */
export const criarDependencias = (env: Env): Dependencias => ({
  questoes: questoesD1(env.DB),
  provas: provasD1(env.DB),
  ranking: rankingD1(env.DB),
  usuarios: usuariosD1(env.DB),
  sessoes: sessoesD1(env.DB),
  administradores: administradoresD1(env.DB),
  login: loginGoogle(env.GOOGLE_CLIENT_ID ?? '', env.GOOGLE_CLIENT_SECRET ?? ''),
  donos: (env.ADMIN_EMAILS ?? '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean),
})
