// Único lugar que liga os casos de uso às implementações da Infrastructure.
import type { CasosDeUso, Env } from './api/ambiente'
import { AdminQuestoes } from './application/admin-questoes'
import { Contas } from './application/contas'
import { Estudo } from './application/estudo'
import { Provas } from './application/provas'
import type { ProvedorLogin } from './domain/portas'
import { GoogleLogin } from './infrastructure/auth/google-login'
import { D1ProvaRepository } from './infrastructure/d1/d1-prova-repository'
import { D1QuestaoRepository } from './infrastructure/d1/d1-questao-repository'
import { D1SessaoRepository } from './infrastructure/d1/d1-sessao-repository'
import { D1UsuarioRepository } from './infrastructure/d1/d1-usuario-repository'

export function montar(
  env: Env,
  login: ProvedorLogin = new GoogleLogin(env.GOOGLE_CLIENT_ID ?? '', env.GOOGLE_CLIENT_SECRET ?? ''),
): CasosDeUso {
  const questoes = new D1QuestaoRepository(env.DB)
  return {
    estudo: new Estudo(questoes),
    provas: new Provas(questoes, new D1ProvaRepository(env.DB)),
    contas: new Contas(new D1UsuarioRepository(env.DB), new D1SessaoRepository(env.DB), login, env.ADMIN_EMAILS ?? ''),
    admin: new AdminQuestoes(questoes),
  }
}
