/** Pode cadastrar questões. O e-mail pode ser adicionado antes do primeiro login. */
export interface Administrador {
  id: number
  email: string
  /** null enquanto a pessoa não tiver entrado no site. */
  apelido: string | null
  adicionadoEm: number
}
