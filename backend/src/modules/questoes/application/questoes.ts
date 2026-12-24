import { ErroDeNegocio } from '../../../shared/domain/erros'
import { criarQuestao, type DadosDaQuestao, type NovaQuestao } from '../domain/questao'
import { questoesDoCsv } from './csv'
import type { UsaQuestoes } from './portas'

const POR_PAGINA = 20
const MAXIMO_POR_IMPORTACAO = 500

const naoEncontrada = () => new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')

export const listarTopicos = ({ questoes }: UsaQuestoes) => questoes.listarTopicos()

export async function listarQuestoes({ questoes }: UsaQuestoes, { pagina, topico }: { pagina: number; topico?: string }) {
  const r = await questoes.listar({ topico, limite: POR_PAGINA, pular: (pagina - 1) * POR_PAGINA })
  return { ...r, pagina, paginas: Math.ceil(r.total / POR_PAGINA) }
}

export async function cadastrarQuestao({ questoes }: UsaQuestoes, dados: DadosDaQuestao, autorId: string) {
  const [id] = await questoes.salvar([criarQuestao(dados)], autorId)
  return id!
}

/** Questões não mudam depois de criadas: editar cria outra versão e devolve o novo id. */
export async function editarQuestao({ questoes }: UsaQuestoes, id: number, dados: DadosDaQuestao, autorId: string) {
  const novoId = await questoes.substituir(id, criarQuestao(dados), autorId)
  if (novoId === null) throw naoEncontrada()
  return novoId
}

export async function desativarQuestao({ questoes }: UsaQuestoes, id: number) {
  if (!(await questoes.desativar(id))) throw naoEncontrada()
}

/** Importa tudo ou nada, apontando todas as questões com problema. */
export async function importarQuestoes({ questoes }: UsaQuestoes, csv: string, autorId: string) {
  const dados = questoesDoCsv(csv)
  if (!dados.length) throw new ErroDeNegocio('invalido', 'O CSV não tem questões')
  if (dados.length > MAXIMO_POR_IMPORTACAO)
    throw new ErroDeNegocio('invalido', `Importe no máximo ${MAXIMO_POR_IMPORTACAO} questões por vez`)

  const erros: string[] = []
  const novas: NovaQuestao[] = []
  dados.forEach((d, i) => {
    try {
      novas.push(criarQuestao(d))
    } catch (e) {
      if (!(e instanceof ErroDeNegocio)) throw e
      erros.push(`questão ${i + 1}: ${e.detalhes?.join('; ') ?? e.message}`)
    }
  })
  if (erros.length) throw new ErroDeNegocio('invalido', 'CSV inválido', erros)
  return (await questoes.salvar(novas, autorId)).length
}
