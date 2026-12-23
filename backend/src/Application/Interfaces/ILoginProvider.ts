export interface ILoginProvider {
  urlDeLogin(dados: { estado: string; desafio: string; retorno: string }): string
  /** Troca o código recebido no retorno pela identidade do usuário. */
  identificar(dados: { codigo: string; verificador: string; retorno: string }): Promise<{
    googleId: string
    email: string
    /** Usado só para sugerir o apelido; não é guardado. */
    nome?: string
  }>
}
