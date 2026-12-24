import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { Dificuldade } from './dificuldade'
import { embaralhar } from './embaralhar'

export interface Alternativa {
  id: string
  texto: string
}

export interface NovaQuestao {
  topico: string
  enunciado: string
  alternativas: Alternativa[]
  corretas: string[]
  explicacao: string
}

export interface Questao extends NovaQuestao {
  id: number
  /** Alunos que acertaram, de 0 a 100. Como a dificuldade, é null enquanto poucos tiverem respondido. */
  percentualDeAcerto: number | null
  dificuldade: Dificuldade | null
}

/** O que o admin preenche, no formulário ou no CSV. */
export interface DadosDaQuestao {
  topico: string
  enunciado: string
  alternativas: { texto: string; correta: boolean }[]
  explicacao?: string
}

const LETRAS = ['a', 'b', 'c', 'd', 'e', 'f']

export function criarQuestao(dados: DadosDaQuestao): NovaQuestao {
  const erros = problemasDaQuestao(dados)
  if (erros.length) throw new ErroDeNegocio('invalido', 'Questão inválida', erros)

  // As letras são sorteadas para não revelar a ordem de cadastro
  // (é comum cadastrar a correta sempre em primeiro).
  const alternativas = embaralhar(dados.alternativas).map((a, i) => ({ ...a, id: LETRAS[i]! }))
  return {
    topico: dados.topico.trim(),
    enunciado: dados.enunciado.trim(),
    alternativas: alternativas.map(({ id, texto }) => ({ id, texto: texto.trim() })),
    corretas: alternativas.filter(a => a.correta).map(a => a.id),
    explicacao: dados.explicacao?.trim() ?? '',
  }
}

function problemasDaQuestao({ topico, enunciado, alternativas }: DadosDaQuestao): string[] {
  const textos = alternativas.map(a => a.texto.trim())
  const corretas = alternativas.filter(a => a.correta).length
  const erros: string[] = []
  if (!topico.trim()) erros.push('informe o tópico')
  if (!enunciado.trim()) erros.push('informe o enunciado')
  if (textos.length < 2 || textos.length > LETRAS.length) erros.push(`informe de 2 a ${LETRAS.length} alternativas`)
  if (textos.some(t => !t)) erros.push('há alternativa vazia')
  if (new Set(textos).size !== textos.length) erros.push('há alternativas repetidas')
  if (corretas === 0) erros.push('marque ao menos uma alternativa correta')
  if (corretas > 0 && corretas === textos.length) erros.push('ao menos uma alternativa deve ser incorreta')
  return erros
}

/** Só acerta quem marca todas as corretas e nenhuma incorreta. */
export function acertou({ corretas }: Pick<Questao, 'corretas'>, marcadas: readonly string[]): boolean {
  const escolhas = new Set(marcadas)
  return escolhas.size === corretas.length && corretas.every(c => escolhas.has(c))
}

/** O que o aluno recebe: sem gabarito e sem explicação. */
export const semGabarito = ({ id, topico, enunciado, alternativas, corretas, dificuldade }: Questao) => ({
  id,
  topico,
  enunciado,
  alternativas: embaralhar(alternativas),
  quantidadeCorretas: corretas.length,
  dificuldade,
})

/** autor: apelido de quem salvou esta versão. */
export type QuestaoComAutor = Questao & { autor: string | null }

export interface Resposta {
  questaoId: number
  alternativas: string[]
}
