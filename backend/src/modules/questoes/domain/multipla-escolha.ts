import { ErroDeNegocio } from '../../../shared/domain/erros'
import { embaralhar } from './embaralhar'
import {
  type Alternativa,
  type DadosDaQuestao,
  LIMITES_DE_TEXTO,
  type NovaQuestao,
  Questao,
  type QuestaoParaAdmin,
  type QuestaoParaAluno,
  type QuestaoSalva,
} from './questao'
import { topicoOficial } from './topicos'

const LETRAS = ['a', 'b', 'c', 'd', 'e', 'f']

/** Uma ou mais alternativas corretas. */
export class QuestaoDeMultiplaEscolha extends Questao {
  readonly alternativas: Alternativa[]
  readonly corretas: string[]

  constructor(dados: QuestaoSalva) {
    super(dados)
    this.alternativas = dados.alternativas
    this.corretas = dados.corretas
  }

  /** Confere o que o admin preencheu e prepara a questão para ser salva. */
  static criar(dados: DadosDaQuestao): NovaQuestao {
    const erros = QuestaoDeMultiplaEscolha.problemas(dados)
    if (erros.length) throw new ErroDeNegocio('invalido', 'Questão inválida', erros)

    // As letras são sorteadas para não revelar a ordem de cadastro
    // (é comum cadastrar a correta sempre em primeiro).
    const alternativas = embaralhar(dados.alternativas).map((a, i) => ({ ...a, id: LETRAS[i]! }))
    return {
      topico: topicoOficial(dados.topico)!, // já conferido em problemas
      enunciado: dados.enunciado.trim(),
      alternativas: alternativas.map(({ id, texto }) => ({ id, texto: texto.trim() })),
      corretas: alternativas.filter(a => a.correta).map(a => a.id),
      explicacao: dados.explicacao?.trim() ?? '',
    }
  }

  private static problemas(dados: DadosDaQuestao): string[] {
    const { alternativas } = dados
    const textos = alternativas.map(a => a.texto.trim())
    const corretas = alternativas.filter(a => a.correta).length
    const erros = Questao.problemasComuns(dados)
    if (textos.length < 2 || textos.length > LETRAS.length) erros.push(`informe de 2 a ${LETRAS.length} alternativas`)
    if (textos.some(t => !t)) erros.push('há alternativa vazia')
    if (alternativas.some(a => a.texto.length > LIMITES_DE_TEXTO.alternativa))
      erros.push(`há alternativa com mais de ${LIMITES_DE_TEXTO.alternativa} caracteres`)
    if (new Set(textos).size !== textos.length) erros.push('há alternativas repetidas')
    if (corretas === 0) erros.push('marque ao menos uma alternativa correta')
    if (corretas > 0 && corretas === textos.length) erros.push('ao menos uma alternativa deve ser incorreta')
    return erros
  }

  /** Só acerta quem marca todas as corretas e nenhuma incorreta. */
  acertou(marcadas: readonly string[]): boolean {
    const escolhas = new Set(marcadas)
    return escolhas.size === this.corretas.length && this.corretas.every(c => escolhas.has(c))
  }

  paraAluno(): QuestaoParaAluno {
    return {
      ...this.camposComuns(),
      alternativas: embaralhar(this.alternativas),
      quantidadeCorretas: this.corretas.length,
    }
  }

  paraAdmin(): QuestaoParaAdmin {
    return {
      ...this.camposComuns(),
      alternativas: this.alternativas,
      corretas: this.corretas,
      explicacao: this.explicacao,
      percentualDeAcerto: this.percentualDeAcerto,
    }
  }
}
