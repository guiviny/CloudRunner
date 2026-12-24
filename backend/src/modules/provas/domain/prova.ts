import { acertou, type Questao, type Resposta } from '../../questoes/domain/questao'

/** Provas menores servem para treinar, mas não pontuam no ranking. */
const MINIMO_PARA_RANKING = 10
const PONTOS_POR_ACERTO = 10
/** Ritmo de prova de certificação: 65 questões em 90 minutos. */
const MS_POR_QUESTAO = (90 * 60_000) / 65
/** Folga para o envio chegar quando o tempo acaba. */
const TOLERANCIA_MS = 30_000

export interface Prova {
  id: string
  /** null quando feita sem login. */
  usuarioId: string | null
  questoes: number[]
  iniciadaEm: number
  expiraEm: number
  finalizadaEm: number | null
}

export type Resultado = ReturnType<typeof corrigirProva>

export const novaProva = (usuarioId: string | null, questoes: number[], agora = Date.now()): Prova => ({
  id: crypto.randomUUID(),
  usuarioId,
  questoes,
  iniciadaEm: agora,
  expiraEm: agora + Math.ceil(questoes.length * MS_POR_QUESTAO),
  finalizadaEm: null,
})

/** Provas feitas sem login podem ser finalizadas por quem tiver o id. */
export const podeAcessar = (prova: Prova, usuarioId: string | null) =>
  prova.usuarioId === null || prova.usuarioId === usuarioId

export function corrigirProva(prova: Prova, gabarito: Questao[], respostas: Resposta[], agora = Date.now()) {
  const questaoPorId = new Map(gabarito.map(q => [q.id, q]))
  const marcadasPorId = new Map(respostas.map(r => [r.questaoId, r.alternativas]))
  const topicos = new Map<string, { topico: string; acertos: number; total: number }>()

  // Percorre as questões da prova, não as respostas: em branco conta como erro
  // e resposta de questão que não estava na prova é ignorada.
  const questoes = prova.questoes.map(id => {
    const questao = questaoPorId.get(id)
    if (!questao) throw new Error(`Questão ${id} da prova ${prova.id} não existe no banco`)
    const { topico, corretas, explicacao, percentualDeAcerto } = questao
    const marcadas = marcadasPorId.get(id) ?? []
    const certa = acertou(questao, marcadas)

    const parcial = topicos.get(topico) ?? { topico, acertos: 0, total: 0 }
    topicos.set(topico, { topico, acertos: parcial.acertos + (certa ? 1 : 0), total: parcial.total + 1 })
    return { questaoId: id, acertou: certa, marcadas, corretas, explicacao, percentualDeAcerto }
  })

  const total = questoes.length
  const acertos = questoes.filter(q => q.acertou).length
  return {
    acertos,
    total,
    percentual: Math.round((acertos / total) * 100),
    pontos: acertos * PONTOS_POR_ACERTO,
    valeRanking: valeRanking(prova, agora),
    topicos: [...topicos.values()],
    questoes,
  }
}

const valeRanking = (prova: Prova, agora: number) =>
  prova.usuarioId !== null && prova.questoes.length >= MINIMO_PARA_RANKING && agora <= prova.expiraEm + TOLERANCIA_MS

export interface ProvaFinalizada {
  id: string
  finalizadaEm: number
  acertos: number
  total: number
  pontos: number
  valeRanking: boolean
}
