export interface Administrador {
  id: number
  email: string
  /** null enquanto a pessoa não tiver entrado no site. */
  apelido: string | null
  adicionadoEm: number
}
