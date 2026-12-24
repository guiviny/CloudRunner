export interface Env {
  DB: D1Database
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  /** E-mails dos donos, separados por vírgula. Os demais admins são adicionados pelo painel. */
  ADMIN_EMAILS?: string
}
