import { ErroDeNegocio } from '../domain/erros'
import type { QuestaoRepository } from '../domain/portas'
import { criarQuestao, type DadosQuestao, type NovaQuestao } from '../domain/questao'
import { questoesDoCsv } from './csv'

const POR_PAGINA = 20
export const MAXIMO_POR_IMPORTACAO = 500

export class AdminQuestoes {
  constructor(private readonly questoes: QuestaoRepository) {}

  async listar(pagina: number, topico?: string) {
    const r = await this.questoes.listar({ topico, limite: POR_PAGINA, pular: (pagina - 1) * POR_PAGINA })
    return { ...r, pagina, paginas: Math.ceil(r.total / POR_PAGINA) }
  }

  async criar(dados: DadosQuestao, agora = Date.now()) {
    const [id] = await this.questoes.salvarTodas([criarQuestao(dados)], agora)
    return id!
  }

  async editar(id: number, dados: DadosQuestao, agora = Date.now()) {
    const novoId = await this.questoes.substituir(id, criarQuestao(dados), agora)
    if (novoId === null) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
    return novoId
  }

  async excluir(id: number) {
    if (!(await this.questoes.desativar(id))) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
  }

  /** Importa tudo ou nada, apontando todas as questões com problema. */
  async importarCsv(texto: string, agora = Date.now()) {
    const dados = questoesDoCsv(texto)
    if (!dados.length) throw new ErroDeNegocio('invalido', 'O CSV não tem questões')
    if (dados.length > MAXIMO_POR_IMPORTACAO)
      throw new ErroDeNegocio('invalido', `Importe no máximo ${MAXIMO_POR_IMPORTACAO} questões por vez`)

    const erros: string[] = []
    const novas: NovaQuestao[] = []
    dados.forEach((d, i) => {
      try {
        novas.push(criarQuestao(d))
      } catch (e) {
        if (!(e instanceof ErroDeNegocio)) throw e
        erros.push(`questão ${i + 1}: ${e.detalhes?.join('; ') ?? e.message}`)
      }
    })
    if (erros.length) throw new ErroDeNegocio('invalido', 'CSV inválido', erros)
    return (await this.questoes.salvarTodas(novas, agora)).length
  }
}
