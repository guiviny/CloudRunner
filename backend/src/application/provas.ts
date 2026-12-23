import { ErroDeNegocio } from '../domain/erros'
import type { ProvaRepository, QuestaoRepository } from '../domain/portas'
import { corrigirProva, iniciarProva, validarQuantidade, type Resposta, type Resultado } from '../domain/prova'
import { ocultarGabarito } from '../domain/questao'

export class Provas {
  constructor(
    private readonly questoes: QuestaoRepository,
    private readonly provas: ProvaRepository,
  ) {}

  async iniciar(usuarioId: string | null, quantidade: number, topicos: string[], agora = Date.now()) {
    validarQuantidade(quantidade)
    const sorteadas = await this.questoes.sortear(quantidade, topicos)
    if (!sorteadas.length) throw new ErroDeNegocio('nao_encontrado', 'Não há questões para os tópicos escolhidos')
    const prova = iniciarProva(usuarioId, sorteadas.map(q => q.id), agora)
    await this.provas.salvar(prova)
    return { id: prova.id, expiraEm: prova.expiraEm, questoes: sorteadas.map(ocultarGabarito) }
  }

  async finalizar(id: string, usuarioId: string | null, respostas: Resposta[], agora = Date.now()): Promise<Resultado> {
    const prova = await this.provas.buscar(id)
    // Prova de outra pessoa responde igual a prova inexistente
    if (!prova || (prova.usuarioId !== null && prova.usuarioId !== usuarioId))
      throw new ErroDeNegocio('nao_encontrado', 'Prova não encontrada')
    if (prova.finalizadaEm !== null) throw new ErroDeNegocio('conflito', 'Esta prova já foi finalizada')

    const gabarito = await this.questoes.buscarPorIds(prova.questoes)
    const resultado = corrigirProva(prova, gabarito, respostas, agora)
    // O banco decide em caso de dois envios simultâneos
    if (!(await this.provas.finalizar(id, resultado, agora)))
      throw new ErroDeNegocio('conflito', 'Esta prova já foi finalizada')
    return resultado
  }

  historico(usuarioId: string) {
    return this.provas.historico(usuarioId, 50)
  }

  ranking() {
    return this.provas.ranking(100)
  }
}
