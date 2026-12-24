import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { UsaQuestoes } from '../../questoes/application/portas'
import { registrarRespostas } from '../../questoes/application/respostas'
import { acertou, type Resposta, semGabarito } from '../../questoes/domain/questao'
import { validarQuantidade } from '../../questoes/domain/sorteio'

export async function sortearParaEstudo({ questoes }: UsaQuestoes, quantidade: number, topicos: string[]) {
  validarQuantidade(quantidade)
  return (await questoes.sortear(quantidade, topicos)).map(semGabarito)
}

export async function responderQuestao(
  { questoes }: UsaQuestoes,
  { questaoId, alternativas }: Resposta,
  usuarioId: string | null,
) {
  const [questao] = await questoes.buscar([questaoId])
  if (!questao) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
  const { corretas, explicacao } = questao
  const certa = acertou(questao, alternativas)
  await registrarRespostas({ questoes }, usuarioId, [{ questaoId, marcadas: alternativas, acertou: certa }])
  return { acertou: certa, corretas, explicacao }
}
