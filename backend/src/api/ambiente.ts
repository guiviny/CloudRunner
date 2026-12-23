import type { AdminQuestoes } from '../application/admin-questoes'
import type { Contas } from '../application/contas'
import type { Estudo } from '../application/estudo'
import type { Provas } from '../application/provas'
import type { Usuario } from '../domain/usuario'

export interface Env {
  DB: D1Database
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  ADMIN_EMAILS?: string
}

export interface CasosDeUso {
  estudo: Estudo
  provas: Provas
  contas: Contas
  admin: AdminQuestoes
}

export type Ambiente = {
  Bindings: Env
  Variables: { casos: CasosDeUso; usuario: Usuario | null }
}

/** Rotas que passaram por exigirLogin. */
export type AmbienteLogado = {
  Bindings: Env
  Variables: { casos: CasosDeUso; usuario: Usuario }
}
