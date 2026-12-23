// Único lugar que liga os serviços às implementações da Infrastructure (como o AddScoped do ASP.NET).
import type { Env, Servicos } from '#Api/Common/Ambiente'
import type { ILoginProvider } from '#Application/Interfaces/ILoginProvider'
import { ContaService } from '#Application/Services/ContaService'
import { EquipeService } from '#Application/Services/EquipeService'
import { EstudoService } from '#Application/Services/EstudoService'
import { ProvaService } from '#Application/Services/ProvaService'
import { QuestaoService } from '#Application/Services/QuestaoService'
import { GoogleLoginProvider } from '#Infrastructure/Auth/GoogleLoginProvider'
import { AdministradorRepository } from '#Infrastructure/Data/Repositories/AdministradorRepository'
import { ProvaRepository } from '#Infrastructure/Data/Repositories/ProvaRepository'
import { QuestaoRepository } from '#Infrastructure/Data/Repositories/QuestaoRepository'
import { SessaoRepository } from '#Infrastructure/Data/Repositories/SessaoRepository'
import { UsuarioRepository } from '#Infrastructure/Data/Repositories/UsuarioRepository'

export function montar(
  env: Env,
  login: ILoginProvider = new GoogleLoginProvider(env.GOOGLE_CLIENT_ID ?? '', env.GOOGLE_CLIENT_SECRET ?? ''),
): Servicos {
  const questoes = new QuestaoRepository(env.DB)
  return {
    estudo: new EstudoService(questoes),
    provas: new ProvaService(questoes, new ProvaRepository(env.DB)),
    contas: new ContaService(new UsuarioRepository(env.DB), new SessaoRepository(env.DB), login),
    equipe: new EquipeService(new AdministradorRepository(env.DB), env.ADMIN_EMAILS ?? ''),
    questoes: new QuestaoService(questoes),
  }
}
