import {
  MAXIMO_QUESTOES,
  MINIMO_PARA_RANKING,
  MS_POR_QUESTAO,
  PONTOS_POR_ACERTO,
  TOLERANCIA_MS,
} from '#Domain/Constants/RegrasDaProva'
import type { Questao } from '#Domain/Entities/Questao'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { Resposta } from '#Domain/ValueObjects/Resposta'
import type { Resultado } from '#Domain/ValueObjects/Resultado'

export class Prova {
  /** Use Prova.iniciar para provas novas; o construtor serve para reconstruir as do banco. */
  constructor(
    readonly id: string,
    readonly usuarioId: string | null,
    readonly questoes: number[],
    readonly iniciadaEm: number,
    readonly expiraEm: number,
    readonly finalizadaEm: number | null,
  ) {}

  static iniciar(usuarioId: string | null, questoes: number[], agora: number): Prova {
    const expiraEm = agora + Math.ceil(questoes.length * MS_POR_QUESTAO)
    return new Prova(crypto.randomUUID(), usuarioId, questoes, agora, expiraEm, null)
  }

  static validarQuantidade(quantidade: number): void {
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > MAXIMO_QUESTOES)
      throw new ErroDeNegocio('invalido', `Escolha entre 1 e ${MAXIMO_QUESTOES} questões`)
  }

  get finalizada(): boolean {
    return this.finalizadaEm !== null
  }

  /** Provas feitas sem login podem ser finalizadas por quem tiver o id. */
  podeSerAcessadaPor(usuarioId: string | null): boolean {
    return this.usuarioId === null || this.usuarioId === usuarioId
  }

  corrigir(gabarito: Questao[], respostas: Resposta[], agora: number): Resultado {
    const porId = new Map(gabarito.map(q => [q.id, q]))
    const marcadasPorId = new Map(respostas.map(r => [r.questaoId, r.alternativas]))
    const topicos = new Map<string, { acertos: number; total: number }>()

    // Percorre as questões da prova, não as respostas: em branco conta como erro
    // e resposta de questão que não estava na prova é ignorada.
    const questoes = this.questoes.map(id => {
      const questao = porId.get(id)
      if (!questao) throw new Error(`Questão ${id} da prova ${this.id} não existe no banco`)
      const marcadas = marcadasPorId.get(id) ?? []
      const acertou = questao.acertou(marcadas)
      const t = topicos.get(questao.topico) ?? { acertos: 0, total: 0 }
      topicos.set(questao.topico, { acertos: t.acertos + (acertou ? 1 : 0), total: t.total + 1 })
      return { questaoId: id, acertou, marcadas, corretas: questao.corretas, explicacao: questao.explicacao }
    })

    const total = questoes.length
    const acertos = questoes.filter(q => q.acertou).length
    return {
      acertos,
      total,
      percentual: Math.round((acertos / total) * 100),
      pontos: acertos * PONTOS_POR_ACERTO,
      valeRanking: this.valeRanking(agora),
      topicos: [...topicos].map(([topico, t]) => ({ topico, ...t })),
      questoes,
    }
  }

  private valeRanking(agora: number): boolean {
    return (
      this.usuarioId !== null && this.questoes.length >= MINIMO_PARA_RANKING && agora <= this.expiraEm + TOLERANCIA_MS
    )
  }
}
