import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { ServicoDeQuestoes } from '../../questoes/application/questoes'
import { type Motivo, Reporte } from '../domain/reporte'
import type { RepositorioDeReportes } from './portas'

const POR_PAGINA = 20

export class ServicoDeReportes {
  constructor(
    private readonly repositorio: RepositorioDeReportes,
    private readonly questoes: ServicoDeQuestoes,
  ) {}

  async reportar(usuarioId: string, questaoId: number, dados: { motivo: Motivo; comentario?: string }): Promise<void> {
    const situacao = await this.repositorio.salvar(usuarioId, questaoId, new Reporte(dados))
    if (situacao === 'analisado') throw new ErroDeNegocio('conflito', 'A equipe já analisou seu reporte desta questão')
    // Acontece em um resultado antigo, que mostra a versão que o aluno respondeu
    if (situacao === 'indisponivel') throw new ErroDeNegocio('nao_encontrado', 'Esta questão já foi alterada ou retirada')
  }

  async listar(pagina: number) {
    const { questoes: reportadas, total } = await this.repositorio.listarAbertos({
      limite: POR_PAGINA,
      pular: (pagina - 1) * POR_PAGINA,
    })
    const questoes = await this.questoes.buscar(reportadas.map(r => r.questaoId))
    const porId = new Map(questoes.map(q => [q.id, q]))
    return {
      questoes: reportadas.map(({ questaoId, reportes }) => ({ questao: porId.get(questaoId)!.paraAdmin(), reportes })),
      total,
      pagina,
      paginas: Math.ceil(total / POR_PAGINA),
    }
  }

  encerrar(ids: number[]): Promise<void> {
    return this.repositorio.encerrar(ids)
  }
}
