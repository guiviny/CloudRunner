import { ErroDeNegocio } from '../domain/erros'
import type { QuestaoRepository } from '../domain/portas'
import { validarQuantidade } from '../domain/prova'
import { acertou, ocultarGabarito } from '../domain/questao'

export class Estudo {
  constructor(private readonly questoes: QuestaoRepository) {}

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
