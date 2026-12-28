import type { Desempenho, Dificuldade } from './dificuldade'
import { topicoOficial } from './topicos'

export interface Alternativa {
  id: string
  texto: string
}

/** Máximo de caracteres de cada texto, no formulário e nos arquivos importados. */
export const LIMITES_DE_TEXTO = { enunciado: 5000, alternativa: 1000, explicacao: 5000 }

/** O que o admin preenche, no formulário ou no arquivo importado. */
export interface DadosDaQuestao {
  topico: string
  enunciado: string
  alternativas: { texto: string; correta: boolean }[]
  explicacao?: string
}

/** Questão já conferida, pronta para ser salva. */
export interface NovaQuestao {
  topico: string
  enunciado: string
  alternativas: Alternativa[]
  corretas: string[]
  explicacao: string
}

export interface QuestaoSalva extends NovaQuestao {
  id: number
  desempenho: Desempenho
}

/** O que o aluno recebe: sem gabarito e sem explicação. */
export interface QuestaoParaAluno {
  id: number
  topico: string
  enunciado: string
  alternativas: Alternativa[]
  quantidadeCorretas: number
  dificuldade: Dificuldade
}

export interface QuestaoParaAdmin extends NovaQuestao {
  id: number
  percentualDeAcerto: number | null
  dificuldade: Dificuldade
}

export interface Resposta {
  questaoId: number
  alternativas: string[]
}

/** O que toda questão tem. Cada tipo é uma subclasse, que sabe se corrigir e se mostrar. */
export abstract class Questao {
  readonly id: number
  readonly topico: string
  readonly enunciado: string
  readonly explicacao: string
  private readonly desempenho: Desempenho

  constructor(dados: Pick<QuestaoSalva, 'id' | 'topico' | 'enunciado' | 'explicacao' | 'desempenho'>) {
    this.id = dados.id
    this.topico = dados.topico
    this.enunciado = dados.enunciado
    this.explicacao = dados.explicacao
    this.desempenho = dados.desempenho
  }

  /** Duas questões são a mesma se o enunciado for igual, sem diferenciar maiúsculas. */
  static chave(enunciado: string): string {
    return enunciado.trim().toLowerCase()
  }

  /** O que vale para qualquer tipo; cada subclasse soma os seus problemas. */
  protected static problemasComuns({ topico, enunciado, explicacao = '' }: Omit<DadosDaQuestao, 'alternativas'>): string[] {
    const erros: string[] = []
    if (!topico.trim()) erros.push('informe o tópico')
    else if (!topicoOficial(topico)) erros.push(`o tópico "${topico.trim()}" não existe`)
    if (!enunciado.trim()) erros.push('informe o enunciado')
    if (enunciado.length > LIMITES_DE_TEXTO.enunciado) erros.push(`o enunciado passa de ${LIMITES_DE_TEXTO.enunciado} caracteres`)
    if (explicacao.length > LIMITES_DE_TEXTO.explicacao) erros.push(`a explicação passa de ${LIMITES_DE_TEXTO.explicacao} caracteres`)
    return erros
  }

  get percentualDeAcerto(): number | null {
    return this.desempenho.percentualDeAcerto
  }

  get dificuldade(): Dificuldade {
    return this.desempenho.dificuldade
  }

  /** O que aluno e admin veem em qualquer tipo. */
  protected camposComuns() {
    return { id: this.id, topico: this.topico, enunciado: this.enunciado, dificuldade: this.dificuldade }
  }

  /** O gabarito, mostrado depois da correção. */
  abstract readonly corretas: string[]
  abstract acertou(marcadas: readonly string[]): boolean
  abstract paraAluno(): QuestaoParaAluno
  abstract paraAdmin(): QuestaoParaAdmin
}
