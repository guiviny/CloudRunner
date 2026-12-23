import { QuestaoPublicaDto } from '#Application/DTOs/QuestaoPublicaDto'
import { Prova } from '#Domain/Entities/Prova'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { IProvaRepository } from '#Domain/Interfaces/IProvaRepository'
import type { IQuestaoRepository } from '#Domain/Interfaces/IQuestaoRepository'
import type { Resposta } from '#Domain/ValueObjects/Resposta'
import type { Resultado } from '#Domain/ValueObjects/Resultado'

export class ProvaService {
  constructor(
    private readonly questoes: IQuestaoRepository,
    private readonly provas: IProvaRepository,
  ) {}

  async iniciar(usuarioId: string | null, quantidade: number, topicos: string[], agora = Date.now()) {
    Prova.validarQuantidade(quantidade)
    const sorteadas = await this.questoes.sortear(quantidade, topicos)
    if (!sorteadas.length) throw new ErroDeNegocio('nao_encontrado', 'Não há questões para os tópicos escolhidos')
    const prova = Prova.iniciar(usuarioId, sorteadas.map(q => q.id), agora)
    await this.provas.salvar(prova)
    return { id: prova.id, expiraEm: prova.expiraEm, questoes: sorteadas.map(QuestaoPublicaDto.de) }
  }

  async finalizar(id: string, usuarioId: string | null, respostas: Resposta[], agora = Date.now()): Promise<Resultado> {
    const prova = await this.provas.buscar(id)
    // Prova de outra pessoa responde igual a prova inexistente
    if (!prova?.podeSerAcessadaPor(usuarioId))
      throw new ErroDeNegocio('nao_encontrado', 'Prova não encontrada')
    if (prova.finalizada) throw new ErroDeNegocio('conflito', 'Esta prova já foi finalizada')

    const gabarito = await this.questoes.buscarPorIds(prova.questoes)
    const resultado = prova.corrigir(gabarito, respostas, agora)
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
