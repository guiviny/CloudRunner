import type { ContaService } from '#Application/Services/ContaService'
import type { EquipeService } from '#Application/Services/EquipeService'
import type { EstudoService } from '#Application/Services/EstudoService'
import type { ProvaService } from '#Application/Services/ProvaService'
import type { QuestaoService } from '#Application/Services/QuestaoService'
import type { Usuario } from '#Domain/Entities/Usuario'

export interface Env {
  DB: D1Database
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  /** E-mails dos donos, separados por vírgula. Os demais admins são adicionados pelo painel. */
  ADMIN_EMAILS?: string
}

export interface Servicos {
  estudo: EstudoService
  provas: ProvaService
  contas: ContaService
  equipe: EquipeService
  questoes: QuestaoService
}

export type Ambiente = {
  Bindings: Env
  Variables: { servicos: Servicos; usuario: Usuario | null }
}
