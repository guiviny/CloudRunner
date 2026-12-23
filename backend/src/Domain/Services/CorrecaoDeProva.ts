import { MINIMO_PARA_RANKING, PONTOS_POR_ACERTO, TOLERANCIA_MS } from '#Domain/Constants/RegrasDaProva'
import type { Prova } from '#Domain/Entities/Prova'
import type { Questao } from '#Domain/Entities/Questao'
import type { Resposta } from '#Domain/ValueObjects/Resposta'
import type { Resultado } from '#Domain/ValueObjects/Resultado'

/** Só acerta quem marca todas as corretas e nenhuma incorreta. */
export function acertou(questao: Pick<Questao, 'corretas'>, marcadas: readonly string[]): boolean {
  const escolhas = new Set(marcadas)
  return escolhas.size === questao.corretas.length && questao.corretas.every(c => escolhas.has(c))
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
