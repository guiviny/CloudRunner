export type CodigoErro = 'invalido' | 'nao_autenticado' | 'proibido' | 'nao_encontrado' | 'conflito'

export class ErroDeNegocio extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string,
    readonly detalhes?: string[],
  ) {
    super(mensagem)
  }
}
