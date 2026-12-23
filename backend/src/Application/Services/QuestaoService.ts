import { questoesDoCsv } from '#Application/Common/LeitorCsv'
import { type DadosQuestao, Questao } from '#Domain/Entities/Questao'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { IQuestaoRepository } from '#Domain/Interfaces/IQuestaoRepository'

const POR_PAGINA = 20
export const MAXIMO_POR_IMPORTACAO = 500

export class QuestaoService {
  constructor(private readonly questoes: IQuestaoRepository) {}

  async listar(pagina: number, topico?: string) {
    const r = await this.questoes.listar({ topico, limite: POR_PAGINA, pular: (pagina - 1) * POR_PAGINA })
    return { ...r, pagina, paginas: Math.ceil(r.total / POR_PAGINA) }
  }

  async criar(dados: DadosQuestao, autorId: string, agora = Date.now()) {
    const [id] = await this.questoes.salvarTodas([Questao.criar(dados)], autorId, agora)
    return id!
  }

  async editar(id: number, dados: DadosQuestao, autorId: string, agora = Date.now()) {
    const novoId = await this.questoes.substituir(id, Questao.criar(dados), autorId, agora)
    if (novoId === null) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
    return novoId
  }

  async excluir(id: number) {
    if (!(await this.questoes.desativar(id))) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
  }

  /** Importa tudo ou nada, apontando todas as questões com problema. */
  async importarCsv(texto: string, autorId: string, agora = Date.now()) {
    const dados = questoesDoCsv(texto)
    if (!dados.length) throw new ErroDeNegocio('invalido', 'O CSV não tem questões')
    if (dados.length > MAXIMO_POR_IMPORTACAO)
      throw new ErroDeNegocio('invalido', `Importe no máximo ${MAXIMO_POR_IMPORTACAO} questões por vez`)

    const erros: string[] = []
    const novas: Questao[] = []
    dados.forEach((d, i) => {
      try {
        novas.push(Questao.criar(d))
      } catch (e) {
        if (!(e instanceof ErroDeNegocio)) throw e
        erros.push(`questão ${i + 1}: ${e.detalhes?.join('; ') ?? e.message}`)
      }
    })
    if (erros.length) throw new ErroDeNegocio('invalido', 'CSV inválido', erros)
    return (await this.questoes.salvarTodas(novas, autorId, agora)).length
  }
}
