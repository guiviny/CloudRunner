import { ErroDeNegocio } from './erros'
import { acertou, type Questao } from './questao'

export const MAXIMO_QUESTOES = 65
/** Provas menores servem para treinar, mas não pontuam no ranking. */
export const MINIMO_PARA_RANKING = 10
export const PONTOS_POR_ACERTO = 10
/** Ritmo de prova de certificação: 65 questões em 90 minutos. */
const MS_POR_QUESTAO = (90 * 60_000) / 65
/** Folga para o envio chegar quando o tempo acaba. */
const TOLERANCIA_MS = 30_000

export interface Prova {
  id: string
  usuarioId: string | null
  questoes: number[]
  iniciadaEm: number
  expiraEm: number
  finalizadaEm: number | null
}

export interface Resposta {
  questaoId: number
  alternativas: string[]
}

export interface Resultado {
  acertos: number
  total: number
  percentual: number
  pontos: number
  valeRanking: boolean
  topicos: { topico: string; acertos: number; total: number }[]
  questoes: { questaoId: number; acertou: boolean; marcadas: string[]; corretas: string[]; explicacao: string }[]
}

export function validarQuantidade(quantidade: number): void {
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > MAXIMO_QUESTOES)
    throw new ErroDeNegocio('invalido', `Escolha entre 1 e ${MAXIMO_QUESTOES} questões`)
}

export function iniciarProva(usuarioId: string | null, questoes: number[], agora: number): Prova {
  return {
    id: crypto.randomUUID(),
    usuarioId,
    questoes,
    iniciadaEm: agora,
    expiraEm: agora + Math.ceil(questoes.length * MS_POR_QUESTAO),
    finalizadaEm: null,
  }
}

export function corrigirProva(prova: Prova, gabarito: Questao[], respostas: Resposta[], agora: number): Resultado {
  const porId = new Map(gabarito.map(q => [q.id, q]))
  const marcadasPorId = new Map(respostas.map(r => [r.questaoId, r.alternativas]))
  const topicos = new Map<string, { acertos: number; total: number }>()

  // Percorre as questões da prova, não as respostas: em branco conta como erro
  // e resposta de questão que não estava na prova é ignorada.
  const questoes = prova.questoes.map(id => {
    const questao = porId.get(id)
    if (!questao) throw new Error(`Questão ${id} da prova ${prova.id} não existe no banco`)
    const marcadas = marcadasPorId.get(id) ?? []
    const certo = acertou(questao, marcadas)
    const t = topicos.get(questao.topico) ?? { acertos: 0, total: 0 }
    topicos.set(questao.topico, { acertos: t.acertos + (certo ? 1 : 0), total: t.total + 1 })
    return { questaoId: id, acertou: certo, marcadas, corretas: questao.corretas, explicacao: questao.explicacao }
  })

  const total = questoes.length
  const acertos = questoes.filter(q => q.acertou).length
  return {
    acertos,
    total,
    percentual: Math.round((acertos / total) * 100),
    pontos: acertos * PONTOS_POR_ACERTO,
    valeRanking:
      prova.usuarioId !== null && total >= MINIMO_PARA_RANKING && agora <= prova.expiraEm + TOLERANCIA_MS,
    topicos: [...topicos].map(([topico, t]) => ({ topico, ...t })),
    questoes,
  }
}
