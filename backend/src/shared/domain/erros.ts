export type CodigoDoErro = 'invalido' | 'nao_autenticado' | 'proibido' | 'nao_encontrado' | 'conflito' | 'muitos_pedidos'

/** Erro esperado, com mensagem pronta para mostrar à pessoa. */
export class ErroDeNegocio extends Error {
  constructor(
    readonly codigo: CodigoDoErro,
    mensagem: string,
    readonly detalhes?: string[],
  ) {
    super(mensagem)
  }
}
