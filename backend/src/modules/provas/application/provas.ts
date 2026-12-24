import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { UsaQuestoes } from '../../questoes/application/portas'
import { registrarRespostas } from '../../questoes/application/respostas'
import { type Resposta, semGabarito } from '../../questoes/domain/questao'
import { validarQuantidade } from '../../questoes/domain/sorteio'
import { corrigirProva, novaProva, podeAcessar, type Resultado } from '../domain/prova'
import type { UsaProvas } from './portas'

const PROVAS_NO_HISTORICO = 50

const jaFinalizada = () => new ErroDeNegocio('conflito', 'Esta prova já foi finalizada')

export async function iniciarProva(
  { questoes, provas }: UsaQuestoes & UsaProvas,
  { usuarioId, quantidade, topicos }: { usuarioId: string | null; quantidade: number; topicos: string[] },
) {
  validarQuantidade(quantidade)
  const sorteadas = await questoes.sortear(quantidade, topicos)
  if (!sorteadas.length) throw new ErroDeNegocio('nao_encontrado', 'Não há questões para os tópicos escolhidos')
  const prova = novaProva(usuarioId, sorteadas.map(q => q.id))
  await provas.salvar(prova)
  return { id: prova.id, expiraEm: prova.expiraEm, questoes: sorteadas.map(semGabarito) }
}

export async function finalizarProva(
  { questoes, provas }: UsaQuestoes & UsaProvas,
  { id, usuarioId, respostas }: { id: string; usuarioId: string | null; respostas: Resposta[] },
): Promise<Resultado> {
  const prova = await provas.buscar(id)
  // Prova de outra pessoa responde igual a prova inexistente
  if (!prova || !podeAcessar(prova, usuarioId)) throw new ErroDeNegocio('nao_encontrado', 'Prova não encontrada')
  if (prova.finalizadaEm !== null) throw jaFinalizada()

  const resultado = corrigirProva(prova, await questoes.buscar(prova.questoes), respostas)
  // O banco decide em caso de dois envios simultâneos
  if (!(await provas.finalizar(id, resultado))) throw jaFinalizada()
  await registrarRespostas({ questoes }, prova.usuarioId, resultado.questoes)
  return resultado
}

export const listarHistorico = ({ provas }: UsaProvas, usuarioId: string) =>
  provas.historico(usuarioId, PROVAS_NO_HISTORICO)
