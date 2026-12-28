export interface Env {
  DB: D1Database
  LIMITE_DE_PROVAS: RateLimit
  LIMITE_DE_PEDIDOS: RateLimit
  LIMITE_DE_SORTEIOS: RateLimit
  LIMITE_DE_GRAVACOES: RateLimit
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  /** E-mails dos donos, separados por vírgula. Os demais admins são adicionados pelo painel. */
  ADMIN_EMAILS?: string
  /** Para onde ir depois do login. Só é preciso se o site estiver em outro endereço, como no ambiente local. */
  URL_DO_SITE?: string
  /** Só nos testes, que mudam as questões direto no banco. */
  SEM_CATALOGO_EM_MEMORIA?: string
}
