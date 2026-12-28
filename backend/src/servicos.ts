import type { Env } from './env'
import { ServicoDeConta } from './modules/conta/application/conta'
import { ServicoDeEquipe } from './modules/equipe/application/equipe'
import { AdministradoresD1 } from './modules/equipe/infrastructure/administradores-d1'
import { ServicoDeEstudo } from './modules/estudo/application/estudo'
import { ServicoDeFavoritas } from './modules/favoritas/application/favoritas'
import { FavoritasD1 } from './modules/favoritas/infrastructure/favoritas-d1'
import { ServicoDeOfensiva } from './modules/ofensiva/application/ofensiva'
import { AtividadeD1 } from './modules/ofensiva/infrastructure/atividade-d1'
import { ServicoDeProvas } from './modules/provas/application/provas'
import { SeloDeProva } from './modules/provas/application/selo'
import { ProvasD1 } from './modules/provas/infrastructure/provas-d1'
import { ServicoDeQuestoes } from './modules/questoes/application/questoes'
import { Catalogo } from './modules/questoes/infrastructure/catalogo'
import { QuestoesD1 } from './modules/questoes/infrastructure/questoes-d1'
import { ServicoDeRanking } from './modules/ranking/application/ranking'
import { RankingD1 } from './modules/ranking/infrastructure/ranking-d1'
import { ServicoDeReportes } from './modules/reportes/application/reportes'
import { ReportesD1 } from './modules/reportes/infrastructure/reportes-d1'
import { ServicoDeLogin } from './shared/application/login'
import { LoginGoogle } from './shared/infrastructure/google'
import { SessoesD1 } from './shared/infrastructure/sessoes-d1'
import { UsuariosD1 } from './shared/infrastructure/usuarios-d1'

/** Fora da classe, que é criada a cada pedido, para durar entre eles. */
const catalogo = new Catalogo(60_000)

/** Monta os serviços, ligando cada um ao D1 e ao Google. As rotas só enxergam os serviços, nunca os repositórios. */
export class Servicos {
  readonly questoes: ServicoDeQuestoes
  readonly estudo: ServicoDeEstudo
  readonly favoritas: ServicoDeFavoritas
  readonly reportes: ServicoDeReportes
  readonly ofensiva: ServicoDeOfensiva
  readonly provas: ServicoDeProvas
  readonly ranking: ServicoDeRanking
  readonly equipe: ServicoDeEquipe
  readonly conta: ServicoDeConta
  readonly login: ServicoDeLogin

  constructor(env: Env) {
    const usuarios = new UsuariosD1(env.DB)
    const donos = (env.ADMIN_EMAILS ?? '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
    const google = new LoginGoogle(env.GOOGLE_CLIENT_ID ?? '', env.GOOGLE_CLIENT_SECRET ?? '')

    this.questoes = new ServicoDeQuestoes(new QuestoesD1(env.DB, env.SEM_CATALOGO_EM_MEMORIA ? undefined : catalogo))
    this.favoritas = new ServicoDeFavoritas(new FavoritasD1(env.DB))
    this.reportes = new ServicoDeReportes(new ReportesD1(env.DB), this.questoes)
    this.ofensiva = new ServicoDeOfensiva(new AtividadeD1(env.DB))
    this.provas = new ServicoDeProvas(
      new ProvasD1(env.DB),
      this.questoes,
      new SeloDeProva(env.GOOGLE_CLIENT_SECRET ?? ''),
      this.ofensiva,
    )
    this.estudo = new ServicoDeEstudo(this.questoes, this.provas, this.ofensiva)
    this.ranking = new ServicoDeRanking(new RankingD1(env.DB))
    this.equipe = new ServicoDeEquipe(donos, new AdministradoresD1(env.DB))
    this.conta = new ServicoDeConta(usuarios)
    this.login = new ServicoDeLogin(google, usuarios, new SessoesD1(env.DB))
  }
}
