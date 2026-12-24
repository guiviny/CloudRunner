import type { UsaQuestoes } from './portas'

/**
 * Conta as respostas para a dificuldade das questões. Só vale a primeira de cada aluno logado:
 * visitantes não têm como ser diferenciados. Questão em branco não conta.
 */
export async function registrarRespostas(
  { questoes }: UsaQuestoes,
  usuarioId: string | null,
  corrigidas: { questaoId: number; marcadas: string[]; acertou: boolean }[],
): Promise<void> {
  const respondidas = corrigidas.filter(c => c.marcadas.length).map(({ questaoId, acertou }) => ({ questaoId, acertou }))
  if (!usuarioId || !respondidas.length) return
  try {
    await questoes.registrarPrimeirasRespostas(usuarioId, respondidas)
  } catch (e) {
    // É só estatística: não pode fazer o aluno perder a correção
    console.error('Falha ao registrar respostas', e)
  }
}
