import { embaralhar } from '#Domain/Common/Embaralhar'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

export interface Alternativa {
  id: string
  texto: string
}

export interface DadosQuestao {
  topico: string
  enunciado: string
  alternativas: { texto: string; correta: boolean }[]
  explicacao?: string
}

const LETRAS = ['a', 'b', 'c', 'd', 'e', 'f']

export class Questao {
  /** Use Questao.criar para questões novas; o construtor serve para reconstruir as do banco. */
  constructor(
    readonly id: number,
    readonly topico: string,
    readonly enunciado: string,
    readonly alternativas: Alternativa[],
    readonly corretas: string[],
    readonly explicacao: string,
  ) {}

  /** Valida e cria uma questão. O id fica 0 até o banco gerar o definitivo. */
  static criar(dados: DadosQuestao): Questao {
    const topico = dados.topico.trim()
    const enunciado = dados.enunciado.trim()
    const textos = dados.alternativas.map(a => a.texto.trim())
    const quantidadeCorretas = dados.alternativas.filter(a => a.correta).length

    const erros: string[] = []
    if (!topico) erros.push('informe o tópico')
    if (!enunciado) erros.push('informe o enunciado')
    if (textos.length < 2 || textos.length > LETRAS.length) erros.push(`informe de 2 a ${LETRAS.length} alternativas`)
    if (textos.some(t => !t)) erros.push('há alternativa vazia')
    if (new Set(textos).size !== textos.length) erros.push('há alternativas repetidas')
    if (quantidadeCorretas === 0) erros.push('marque ao menos uma alternativa correta')
    if (quantidadeCorretas > 0 && quantidadeCorretas === textos.length) erros.push('ao menos uma alternativa deve ser incorreta')
    if (erros.length) throw new ErroDeNegocio('invalido', 'Questão inválida', erros)

    // As letras são sorteadas para não revelar a ordem de cadastro
    // (é comum cadastrar a correta sempre em primeiro).
    const alternativas = embaralhar(dados.alternativas).map((a, i) => ({
      id: LETRAS[i]!,
      texto: a.texto.trim(),
      correta: a.correta,
    }))
    return new Questao(
      0,
      topico,
      enunciado,
      alternativas.map(({ id, texto }) => ({ id, texto })),
      alternativas.filter(a => a.correta).map(a => a.id),
      dados.explicacao?.trim() ?? '',
    )
  }

  /** Só acerta quem marca todas as corretas e nenhuma incorreta. */
  acertou(marcadas: readonly string[]): boolean {
    const escolhas = new Set(marcadas)
    return escolhas.size === this.corretas.length && this.corretas.every(c => escolhas.has(c))
  }
}
