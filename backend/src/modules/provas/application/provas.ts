import { sha256 } from '../../../shared/application/hash'
import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { ServicoDeOfensiva } from '../../ofensiva/application/ofensiva'
import type { ServicoDeQuestoes } from '../../questoes/application/questoes'
import type { Resposta } from '../../questoes/domain/questao'
import { PESOS_DA_PROVA } from '../../questoes/domain/topicos'
import { MISTURA_DO_NIVEL, type Nivel, nivelPeloAcerto, PROVAS_PARA_O_NIVEL } from '../domain/nivel'
import { LIMITES_DE_INICIO, Prova, type ProvaFinalizada, type Resultado, TOLERANCIA_MS } from '../domain/prova'
import type { RepositorioDeProvas } from './portas'
import type { SeloDeProva } from './selo'

const PROVAS_NO_HISTORICO = 50
/** Folga para entregar com atraso, sem valer ranking. */
const GUARDAR_VENCIDAS_MS = 24 * 60 * 60_000

const naoEncontrada = () => new ErroDeNegocio('nao_encontrado', 'Prova não encontrada')
const jaFinalizada = () => new ErroDeNegocio('conflito', 'Esta prova já foi finalizada')

export class ServicoDeProvas {
  constructor(
    private readonly repositorio: RepositorioDeProvas,
    private readonly questoes: ServicoDeQuestoes,
    private readonly selo: SeloDeProva,
    private readonly ofensiva: ServicoDeOfensiva,
  ) {}

  async iniciar({ usuarioId, quantidade, topicos }: { usuarioId: string | null; quantidade: number; topicos: string[] }) {
    const nivel = usuarioId ? await this.nivelDe(usuarioId) : null
    const sorteadas = await this.questoes.sortear(quantidade, {
      topicos,
      priorizarIneditasDe: usuarioId ?? undefined,
      // Ao escolher tópicos, o aluno quer treiná-los por igual, não a proporção da prova real. Os pesos iguais
      // valem antes da mistura: sem eles, um tópico fácil quase sumiria da prova de um especialista
      pesos: topicos.length ? topicos.map(topico => ({ topico, peso: 1 })) : PESOS_DA_PROVA,
      mistura: nivel ? MISTURA_DO_NIVEL[nivel] : undefined,
    })
    if (!sorteadas.length) throw new ErroDeNegocio('nao_encontrado', 'Não há questões para os tópicos escolhidos')
    const prova = Prova.iniciar(usuarioId, sorteadas.map(q => q.id))
    if (usuarioId && !(await this.repositorio.salvar(prova, LIMITES_DE_INICIO)))
      throw new ErroDeNegocio('muitos_pedidos', 'Você chegou ao limite de provas: 5 por minuto e 20 a cada 24 horas')
    const id = usuarioId ? prova.id : await this.selo.selar(prova)
    return { id, expiraEm: prova.expiraEm, questoes: sorteadas.map(q => q.paraAluno()) }
  }

  async finalizar({ id, usuarioId, respostas }: { id: string; usuarioId: string | null; respostas: Resposta[] }): Promise<Resultado> {
    const deVisitante = await this.selo.abrir(id)
    if (deVisitante) {
      // Mesmo prazo da limpeza das entregas: enquanto a prova é aceita, o registro dela existe
      if (deVisitante.expiraEm < Date.now() - GUARDAR_VENCIDAS_MS) throw naoEncontrada()
      return this.entregarDeVisitante(deVisitante, respostas)
    }

    const prova = await this.repositorio.buscar(id)
    // Prova de outra pessoa responde igual a prova inexistente
    if (!prova?.podeSerAcessadaPor(usuarioId)) throw naoEncontrada()
    if (prova.finalizada) throw jaFinalizada()

    const gabarito = await this.questoes.buscar(prova.questoes)
    const resultado = prova.corrigir(gabarito, respostas, Date.now(), await this.repositorio.gabaritoJaVisto(prova))
    // O banco decide em caso de dois envios simultâneos
    if (!(await this.repositorio.finalizar(id, resultado))) throw jaFinalizada()
    await this.questoes.registrarRespostas(prova.usuarioId, resultado.questoes)
    await this.ofensiva.registrar(prova.usuarioId, resultado.questoes.filter(q => q.marcadas.length).length)
    // Provas de visitante gravadas antes do selo também só mostram a nota
    return prova.usuarioId ? resultado : { ...resultado, questoes: [] }
  }

  /**
   * Sem login, só a nota: o gabarito serviria para uma prova do ranking aberta em outra janela.
   * Vale quem iniciou, não quem entrega: senão, bastaria iniciar sem login e entregar logado.
   *
   * Vale um só conjunto de respostas: trocando uma letra por vez, a nota também revelaria o gabarito. Reenviar o mesmo
   * devolve a mesma nota, para quem perdeu a conexão antes de recebê-la.
   */
  private async entregarDeVisitante(prova: Prova, respostas: Resposta[]): Promise<Resultado> {
    // Corrige exatamente o que entra no hash: respostas com o mesmo hash não podem ter notas diferentes
    const normalizadas = prova.normalizar(respostas)
    // Antes de gravar: se a correção falhar, a entrega não é consumida
    const resultado = prova.corrigir(await this.questoes.buscar(prova.questoes), normalizadas)
    const respostasHash = await sha256(JSON.stringify(normalizadas.map(r => [r.questaoId, r.alternativas])))
    const valida = await this.repositorio.registrarEntregaDeVisitante({
      provaHash: await sha256(prova.id),
      respostasHash,
      pontos: resultado.pontos,
      expiraEm: prova.expiraEm,
    })
    if (valida.respostasHash !== respostasHash) throw jaFinalizada()
    return { ...resultado, pontos: valida.pontos, questoes: [] }
  }

  /** Pelo acerto nas últimas provas que valeram para o ranking; null se não houver nenhuma. */
  async nivelDe(usuarioId: string): Promise<Nivel | null> {
    return nivelPeloAcerto(await this.repositorio.acertoRecente(usuarioId, PROVAS_PARA_O_NIVEL))
  }

  /** Questões cujo gabarito o aluno ainda não pode ver, porque a prova delas ainda pode valer ranking. Inclui as outras versões delas. */
  questoesEmAberto(usuarioId: string): Promise<number[]> {
    return this.repositorio.questoesEmAberto(usuarioId, Date.now() - TOLERANCIA_MS)
  }

  /** Provas abandonadas e as antigas, sem login, não servem para mais nada depois do prazo. */
  apagarVencidas(): Promise<void> {
    return this.repositorio.apagarVencidas(Date.now() - GUARDAR_VENCIDAS_MS)
  }

  /** Só depois que a prova deixa de ser aceita: antes, apagar o registro permitiria outra entrega. */
  apagarEntregasDeVisitanteVencidas(): Promise<void> {
    return this.repositorio.apagarEntregasDeVisitante(Date.now() - GUARDAR_VENCIDAS_MS)
  }

  listarHistorico(usuarioId: string): Promise<ProvaFinalizada[]> {
    return this.repositorio.historico(usuarioId, PROVAS_NO_HISTORICO)
  }
}
