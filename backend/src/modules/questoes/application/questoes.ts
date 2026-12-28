import { ErroDeNegocio } from '../../../shared/domain/erros'
import { type AcertoNoTopico, ordenarPorNecessidade } from '../domain/acerto-por-topico'
import { FabricaDeQuestoes } from '../domain/fabrica'
import { type DadosDaQuestao, type NovaQuestao, Questao } from '../domain/questao'
import { type FiltroDoSorteio, validarQuantidade } from '../domain/sorteio'
import { PESOS_DA_PROVA, TOPICOS } from '../domain/topicos'
import type { RepositorioDeQuestoes } from './portas'

const POR_PAGINA = 20
const MAXIMO_POR_IMPORTACAO = 500

const naoEncontrada = () => new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')

export class ServicoDeQuestoes {
  constructor(private readonly repositorio: RepositorioDeQuestoes) {}

  /** Os que uma questão pode ter, na ordem do guia da prova. */
  listarTopicosPermitidos(): string[] {
    return [...TOPICOS]
  }

  /** Só os que têm questões ativas, na ordem do guia da prova: são os que o aluno vê. */
  async listarTopicos() {
    const quantidades = new Map((await this.repositorio.listarTopicos()).map(t => [t.topico, t.questoes]))
    return PESOS_DA_PROVA.flatMap(({ topico, peso }) => {
      const questoes = quantidades.get(topico)
      return questoes ? [{ topico, peso, questoes }] : []
    })
  }

  async listar({ pagina, topico }: { pagina: number; topico?: string }) {
    const { questoes, total } = await this.repositorio.listar({ topico, limite: POR_PAGINA, pular: (pagina - 1) * POR_PAGINA })
    return {
      questoes: questoes.map(({ questao, autor }) => ({ ...questao.paraAdmin(), autor })),
      total,
      pagina,
      paginas: Math.ceil(total / POR_PAGINA),
    }
  }

  /** Sem gabarito: o aluno só o vê ao refazer a questão. */
  async listarErradas(usuarioId: string, { pagina, topico }: { pagina: number; topico?: string }) {
    const { questoes, total } = await this.repositorio.listarErradas(usuarioId, {
      topico,
      limite: POR_PAGINA,
      pular: (pagina - 1) * POR_PAGINA,
    })
    return { questoes: questoes.map(q => q.paraAluno()), total, pagina, paginas: Math.ceil(total / POR_PAGINA) }
  }

  async acertoPorTopico(usuarioId: string): Promise<AcertoNoTopico[]> {
    return ordenarPorNecessidade(await this.repositorio.contarRespostasPorTopico(usuarioId))
  }

  async sortear(quantidade: number, filtro: FiltroDoSorteio): Promise<Questao[]> {
    validarQuantidade(quantidade)
    return this.repositorio.sortear(quantidade, filtro)
  }

  /** Inclui as desativadas, para corrigir provas já iniciadas. */
  buscar(ids: number[]): Promise<Questao[]> {
    return this.repositorio.buscar(ids)
  }

  async cadastrar(dados: DadosDaQuestao, autorId: string): Promise<number> {
    const [id] = await this.repositorio.salvar([FabricaDeQuestoes.criar(dados)], autorId)
    return id!
  }

  /** Questões não mudam depois de criadas: editar cria outra versão e devolve o novo id. */
  async editar(id: number, dados: DadosDaQuestao, autorId: string): Promise<number> {
    const novoId = await this.repositorio.substituir(id, FabricaDeQuestoes.criar(dados), autorId)
    if (novoId === null) throw naoEncontrada()
    return novoId
  }

  async desativar(id: number): Promise<void> {
    if (!(await this.repositorio.desativar(id))) throw naoEncontrada()
  }

  /** Importa tudo ou nada, apontando todas as questões com problema, inclusive as repetidas. */
  async importar(dados: DadosDaQuestao[], autorId: string): Promise<number> {
    if (!dados.length) throw new ErroDeNegocio('invalido', 'O arquivo não tem questões')
    if (dados.length > MAXIMO_POR_IMPORTACAO)
      throw new ErroDeNegocio('invalido', `Importe no máximo ${MAXIMO_POR_IMPORTACAO} questões por vez`)

    const chaves = dados.map(d => Questao.chave(d.enunciado))
    const primeiraComAChave = new Map<string, number>()
    const novas: NovaQuestao[] = []
    // Os problemas de cada questão, na ordem do arquivo
    const problemas = dados.map((d, i) => {
      const chave = chaves[i]!
      const anterior = primeiraComAChave.get(chave)
      if (!anterior) primeiraComAChave.set(chave, i + 1)
      const repete = chave && anterior ? `repete a questão ${anterior} do arquivo` : null
      try {
        novas.push(FabricaDeQuestoes.criar(d))
        return { repete, invalida: null }
      } catch (e) {
        if (!(e instanceof ErroDeNegocio)) throw e
        return { repete, invalida: e.detalhes?.join('; ') ?? e.message }
      }
    })

    // O próprio comando que grava confere as repetidas: entre conferir e gravar, outra importação poderia entrar
    if (!problemas.some(p => p.repete || p.invalida)) {
      const importadas = await this.repositorio.salvarIneditas(novas, autorId)
      if (importadas) return importadas
    }

    const jaCadastradas = new Set(await this.repositorio.chavesCadastradas(chaves))
    const erros = problemas.flatMap(({ repete, invalida }, i) =>
      [jaCadastradas.has(chaves[i]!) ? 'já está cadastrada' : repete, invalida].filter(p => p !== null).map(p => `questão ${i + 1}: ${p}`),
    )
    // Sem erros aqui, a questão que impediu a gravação acabou de ser excluída
    throw new ErroDeNegocio('invalido', 'Arquivo inválido', erros.length ? erros : ['as questões mudaram durante a importação; tente de novo'])
  }

  /**
   * Guarda as respostas dos alunos logados: a primeira conta para a dificuldade da questão, e a mais
   * recente diz se ele ainda a erra. Visitantes não têm como ser diferenciados. Questão em branco não conta.
   */
  async registrarRespostas(
    usuarioId: string | null,
    corrigidas: { questaoId: number; marcadas: string[]; acertou: boolean }[],
  ): Promise<void> {
    const respondidas = corrigidas.filter(c => c.marcadas.length).map(({ questaoId, acertou }) => ({ questaoId, acertou }))
    if (!usuarioId || !respondidas.length) return
    try {
      await this.repositorio.registrarRespostas(usuarioId, respondidas)
    } catch (e) {
      // Só alimenta a dificuldade e o treino: não pode fazer o aluno perder a correção
      console.error('Falha ao registrar respostas', e)
    }
  }
}
