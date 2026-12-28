import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { Dificuldade } from './dificuldade'
import { embaralhar } from './embaralhar'
import type { PesoDoTopico } from './topicos'

export const MAXIMO_DE_QUESTOES = 65

/** erradas: a última resposta do aluno foi errada. ineditas: ele nunca respondeu. */
export const SITUACOES = ['erradas', 'ineditas', 'favoritas'] as const
export type Situacao = (typeof SITUACOES)[number]

/** Que parte da prova deve ter cada dificuldade, em porcentagem. */
export type Mistura = Record<Dificuldade, number>

/** Listas vazias não filtram nada. */
export interface FiltroDoSorteio {
  topicos: string[]
  dificuldades?: Dificuldade[]
  /** Só as questões nesta situação para o aluno. */
  apenas?: { situacao: Situacao; usuarioId: string }
  /** Ids que ficam de fora. */
  exceto?: number[]
  /** Aluno cujas questões já respondidas só entram para completar a quantidade. */
  priorizarIneditasDe?: string
  /** Reparte a quantidade entre os tópicos. Sem eles, a divisão é igual. */
  pesos?: PesoDoTopico[]
  /** Vale depois dos pesos e das inéditas. Se faltarem questões de uma dificuldade, as outras completam. */
  mistura?: Mistura
}

/** O que o sorteio precisa saber de cada questão que passou nos filtros. */
export interface Candidata {
  id: number
  topico: string
  dificuldade: Dificuldade
  /** Só é verdadeira com priorizarIneditasDe. */
  respondida: boolean
}

/** Escolhe até `quantidade` ids, sem repetir. A ordem devolvida não é aleatória: embaralhe antes de mostrar. */
export function sortearIds(
  candidatas: readonly Candidata[],
  quantidade: number,
  { pesos = [], mistura }: Pick<FiltroDoSorteio, 'pesos' | 'mistura'>,
): number[] {
  const pesoDoTopico = new Map(pesos.map(p => [p.topico, p.peso]))
  // Uma fila por tópico com peso. Sem pesos, todos ficam na mesma, e o peso não muda nada
  const comFila = candidatas.map(c => ({
    ...c,
    fila: pesoDoTopico.has(c.topico) ? c.topico : null,
    peso: pesoDoTopico.get(c.topico) ?? 1,
    // Sem mistura, há uma faixa só
    faixa: mistura ? c.dificuldade : null,
  }))
  type NaFila = (typeof comFila)[number]
  const grupo = (c: NaFila) => `${c.respondida} ${c.faixa} ${c.fila}`

  // Pegar as menores posições reparte a fila igualmente entre os tópicos. Quem passa da quantidade já perdeu a vez:
  // há pelo menos `quantidade` questões do mesmo grupo na frente. Tirá-las aqui deixa o resto barato.
  const comPosicao = numerar(comFila, 'posicao', c => `${c.respondida} ${c.faixa} ${c.topico}`, () => 0)
    .filter(c => c.posicao <= quantidade)
  // Ordenar por (número - 0,5) / parte reparte as vagas pelo método de Sainte-Laguë:
  // primeiro entre as dificuldades, dentro de cada fila, e depois entre as filas.
  const naFaixa = numerar(comPosicao, 'naFaixa', grupo, (a, b) => a.posicao - b.posicao)
  const vezNaFila = (c: (typeof naFaixa)[number]) => (c.naFaixa - 0.5) / (mistura?.[c.dificuldade] ?? 1)
  const naFila = numerar(naFaixa, 'ordem', c => `${c.fila}`, (a, b) =>
    Number(a.respondida) - Number(b.respondida) || vezNaFila(a) - vezNaFila(b),
  )
  const vez = (c: (typeof naFila)[number]) => (c.ordem - 0.5) / c.peso
  return ordenar(naFila, (a, b) => vez(a) - vez(b)).slice(0, quantidade).map(c => c.id)
}

/** Embaralhar de novo a cada vez desempata na sorte. Com a mesma ordem, o tópico com mais questões ganharia os empates. */
const ordenar = <T>(itens: readonly T[], comparar: (a: T, b: T) => number): T[] => embaralhar(itens).sort(comparar)

/** Ordena e anota, em `campo`, o número de cada item dentro do seu grupo, a partir de 1. */
function numerar<T extends object, C extends string>(
  itens: readonly T[],
  campo: C,
  grupo: (item: T) => string,
  comparar: (a: T, b: T) => number,
) {
  const contagem = new Map<string, number>()
  return ordenar(itens, comparar).map(item => {
    const chave = grupo(item)
    const numero = (contagem.get(chave) ?? 0) + 1
    contagem.set(chave, numero)
    return { ...item, [campo]: numero } as T & Record<C, number>
  })
}

export function validarQuantidade(quantidade: number): void {
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > MAXIMO_DE_QUESTOES)
    throw new ErroDeNegocio('invalido', `Escolha entre 1 e ${MAXIMO_DE_QUESTOES} questões`)
}
