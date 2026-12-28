import type { Dificuldade } from '../../questoes/domain/dificuldade'
import type { Questao, Resposta } from '../../questoes/domain/questao'

/** Provas menores servem para treinar, mas não pontuam no ranking. */
const MINIMO_PARA_RANKING = 10
/** Quem sobe de nível recebe questões mais difíceis: elas valem mais para não o prejudicar no ranking. */
const PONTOS_POR_ACERTO: Record<Dificuldade, number> = { facil: 10, media: 15, dificil: 20 }
/** Ritmo de prova de certificação: 65 questões em 90 minutos. */
const MS_POR_QUESTAO = (90 * 60_000) / 65
/** Folga para o envio chegar quando o tempo acaba. */
export const TOLERANCIA_MS = 30_000

/** Quantas provas a mesma conta inicia em cada janela. Conta as iniciadas, mesmo sem entregar. */
export const LIMITES_DE_INICIO = [
  { maximo: 5, janelaMs: 60_000 },
  { maximo: 20, janelaMs: 24 * 60 * 60_000 },
]

/** Por navegador, para quem não entrou. */
export const LIMITE_DE_VISITANTE = { maximo: 3, janelaMs: 24 * 60 * 60_000 }

export interface DadosDaProva {
  id: string
  /** null quando feita sem login. */
  usuarioId: string | null
  questoes: number[]
  iniciadaEm: number
  expiraEm: number
  finalizadaEm: number | null
}

export type Resultado = ReturnType<Prova['corrigir']>

export class Prova {
  readonly id: string
  readonly usuarioId: string | null
  readonly questoes: number[]
  readonly iniciadaEm: number
  readonly expiraEm: number
  private readonly finalizadaEm: number | null

  constructor(dados: DadosDaProva) {
    this.id = dados.id
    this.usuarioId = dados.usuarioId
    this.questoes = dados.questoes
    this.iniciadaEm = dados.iniciadaEm
    this.expiraEm = dados.expiraEm
    this.finalizadaEm = dados.finalizadaEm
  }

  static iniciar(usuarioId: string | null, questoes: number[], agora = Date.now()): Prova {
    return new Prova({
      id: crypto.randomUUID(),
      usuarioId,
      questoes,
      iniciadaEm: agora,
      expiraEm: agora + Math.ceil(questoes.length * MS_POR_QUESTAO),
      finalizadaEm: null,
    })
  }

  get finalizada(): boolean {
    return this.finalizadaEm !== null
  }

  /** Provas feitas sem login podem ser finalizadas por quem tiver o id. */
  podeSerAcessadaPor(usuarioId: string | null): boolean {
    return this.usuarioId === null || this.usuarioId === usuarioId
  }

  /**
   * As respostas que contam, sempre na mesma forma: na ordem da prova, com as letras em ordem e sem repetição, sem as em
   * branco e sem as de fora da prova. Letra inexistente fica, porque muda a correção. Se a questão repetir, vale a
   * última, como em corrigir.
   */
  normalizar(respostas: Resposta[]): Resposta[] {
    const marcadasPorId = new Map(respostas.map(r => [r.questaoId, r.alternativas]))
    return this.questoes
      .map(questaoId => ({ questaoId, alternativas: [...new Set(marcadasPorId.get(questaoId))].sort() }))
      .filter(r => r.alternativas.length)
  }

  corrigir(gabarito: Questao[], respostas: Resposta[], agora = Date.now(), gabaritoJaVisto = false) {
    const questaoPorId = new Map(gabarito.map(q => [q.id, q]))
    const marcadasPorId = new Map(respostas.map(r => [r.questaoId, r.alternativas]))
    const topicos = new Map<string, { topico: string; acertos: number; total: number }>()
    let pontos = 0

    // Percorre as questões da prova, não as respostas: em branco conta como erro
    // e resposta de questão que não estava na prova é ignorada.
    const questoes = this.questoes.map(id => {
      const questao = questaoPorId.get(id)
      if (!questao) throw new Error(`Questão ${id} da prova ${this.id} não existe no banco`)
      const { topico, corretas, explicacao, percentualDeAcerto } = questao
      const marcadas = marcadasPorId.get(id) ?? []
      const acertou = questao.acertou(marcadas)
      if (acertou) pontos += PONTOS_POR_ACERTO[questao.dificuldade]

      const parcial = topicos.get(topico) ?? { topico, acertos: 0, total: 0 }
      topicos.set(topico, { topico, acertos: parcial.acertos + (acertou ? 1 : 0), total: parcial.total + 1 })
      return { questaoId: id, acertou, marcadas, corretas, explicacao, percentualDeAcerto }
    })

    const total = questoes.length
    const acertos = questoes.filter(q => q.acertou).length
    return {
      acertos,
      total,
      percentual: Math.round((acertos / total) * 100),
      pontos,
      valeRanking: !gabaritoJaVisto && this.valeRanking(agora),
      topicos: [...topicos.values()],
      questoes,
    }
  }

  private valeRanking(agora: number): boolean {
    return (
      this.usuarioId !== null && this.questoes.length >= MINIMO_PARA_RANKING && agora <= this.expiraEm + TOLERANCIA_MS
    )
  }
}

export interface ProvaFinalizada {
  id: string
  finalizadaEm: number
  acertos: number
  total: number
  pontos: number
  valeRanking: boolean
}
