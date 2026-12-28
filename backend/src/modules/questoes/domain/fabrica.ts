import { QuestaoDeMultiplaEscolha } from './multipla-escolha'
import type { DadosDaQuestao, NovaQuestao, Questao, QuestaoSalva } from './questao'

/** Único lugar que escolhe a classe da questão. Os outros passos para criar um tipo estão no README. */
export class FabricaDeQuestoes {
  /** A partir do que o admin preencheu. */
  static criar(dados: DadosDaQuestao): NovaQuestao {
    return QuestaoDeMultiplaEscolha.criar(dados)
  }

  /** A partir do que estava no banco. */
  static restaurar(salva: QuestaoSalva): Questao {
    return new QuestaoDeMultiplaEscolha(salva)
  }
}
