import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { ServicoDeOfensiva } from '../../ofensiva/application/ofensiva'
import type { ServicoDeProvas } from '../../provas/application/provas'
import type { ServicoDeQuestoes } from '../../questoes/application/questoes'
import type { Dificuldade } from '../../questoes/domain/dificuldade'
import type { QuestaoParaAluno, Resposta } from '../../questoes/domain/questao'
import type { Situacao } from '../../questoes/domain/sorteio'

export interface PedidoDeSorteio {
  quantidade: number
  topicos: string[]
  dificuldades: Dificuldade[]
  /** Só as questões nesta situação para o aluno; exige login. */
  situacao?: Situacao
  usuarioId: string | null
}

export class ServicoDeEstudo {
  constructor(
    private readonly questoes: ServicoDeQuestoes,
    private readonly provas: ServicoDeProvas,
    private readonly ofensiva: ServicoDeOfensiva,
  ) {}

  async sortear({ quantidade, topicos, dificuldades, situacao, usuarioId }: PedidoDeSorteio): Promise<QuestaoParaAluno[]> {
    if (situacao && !usuarioId) throw new ErroDeNegocio('nao_autenticado', 'Entre na sua conta para usar este filtro')
    const apenas = situacao && usuarioId ? { situacao, usuarioId } : undefined
    // Não sorteia o que "responder" recusaria
    const exceto = usuarioId ? await this.provas.questoesEmAberto(usuarioId) : []
    const filtro = { topicos, dificuldades, apenas }
    const sorteadas = await this.questoes.sortear(quantidade, { ...filtro, exceto })
    if (!sorteadas.length && exceto.length && (await this.questoes.sortear(1, filtro)).length)
      throw new ErroDeNegocio('conflito', 'Essas questões estão na sua prova em andamento. Entregue a prova ou espere o prazo acabar')
    return sorteadas.map(q => q.paraAluno())
  }

  listarErradas(usuarioId: string, filtro: { pagina: number; topico?: string }) {
    return this.questoes.listarErradas(usuarioId, filtro)
  }

  acertoPorTopico(usuarioId: string) {
    return this.questoes.acertoPorTopico(usuarioId)
  }

  /** Exige login para saber se a questão está em uma prova aberta do aluno: a correção entregaria o gabarito dela. */
  async responder({ questaoId, alternativas }: Resposta, usuarioId: string) {
    if ((await this.provas.questoesEmAberto(usuarioId)).includes(questaoId))
      throw new ErroDeNegocio('conflito', 'Esta questão está na sua prova em andamento. Entregue a prova ou espere o prazo acabar')
    const [questao] = await this.questoes.buscar([questaoId])
    if (!questao) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
    const { corretas, explicacao } = questao
    const acertou = questao.acertou(alternativas)
    await this.questoes.registrarRespostas(usuarioId, [{ questaoId, marcadas: alternativas, acertou }])
    await this.ofensiva.registrar(usuarioId, alternativas.length ? 1 : 0)
    return { acertou, corretas, explicacao }
  }
}
