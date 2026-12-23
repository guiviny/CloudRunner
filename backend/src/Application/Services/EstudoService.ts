import { QuestaoPublicaDto } from '#Application/DTOs/QuestaoPublicaDto'
import { Prova } from '#Domain/Entities/Prova'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { IQuestaoRepository } from '#Domain/Interfaces/IQuestaoRepository'

export class EstudoService {
  constructor(private readonly questoes: IQuestaoRepository) {}

  topicos() {
    return this.questoes.listarTopicos()
  }

  async sortear(quantidade: number, topicos: string[]) {
    Prova.validarQuantidade(quantidade)
    return (await this.questoes.sortear(quantidade, topicos)).map(QuestaoPublicaDto.de)
  }

  async responder(questaoId: number, marcadas: string[]) {
    const [questao] = await this.questoes.buscarPorIds([questaoId])
    if (!questao) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
    return { acertou: questao.acertou(marcadas), corretas: questao.corretas, explicacao: questao.explicacao }
  }
}
