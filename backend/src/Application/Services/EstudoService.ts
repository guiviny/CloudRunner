import { ocultarGabarito } from '#Application/DTOs/QuestaoPublicaDto'
import { validarQuantidade } from '#Domain/Entities/Prova'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { IQuestaoRepository } from '#Domain/Interfaces/IQuestaoRepository'
import { acertou } from '#Domain/Services/CorrecaoDeProva'

export class EstudoService {
  constructor(private readonly questoes: IQuestaoRepository) {}

  topicos() {
    return this.questoes.listarTopicos()
  }

  async sortear(quantidade: number, topicos: string[]) {
    validarQuantidade(quantidade)
    return (await this.questoes.sortear(quantidade, topicos)).map(ocultarGabarito)
  }

  async responder(questaoId: number, marcadas: string[]) {
    const [questao] = await this.questoes.buscarPorIds([questaoId])
    if (!questao) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
    return { acertou: acertou(questao, marcadas), corretas: questao.corretas, explicacao: questao.explicacao }
  }
}
