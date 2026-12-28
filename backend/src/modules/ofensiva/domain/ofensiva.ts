const MS_POR_DIA = 24 * 60 * 60_000
/** UTC-3 fixo, igual ao dia do ranking: o Brasil não tem mais horário de verão. */
const FUSO_DE_BRASILIA_MS = 3 * 60 * 60_000
/** 53 semanas, contando hoje: o que cabe no mapa de atividade. */
const DIAS_NO_MAPA = 53 * 7

export interface AtividadeDoDia {
  /** AAAA-MM-DD, no horário de Brasília. */
  dia: string
  respostas: number
}

export interface Ofensiva {
  hoje: string
  atual: number
  recorde: number
  respondeuHoje: boolean
  dias: AtividadeDoDia[]
}

export const diaDeBrasilia = (ms: number): string => new Date(ms - FUSO_DE_BRASILIA_MS).toISOString().slice(0, 10)

/** Dias corridos desde 1970, para comparar datas sem se preocupar com o tamanho de meses e anos. */
const numeroDoDia = (dia: string): number => Date.parse(dia) / MS_POR_DIA

/** Recebe todo o histórico, um item por dia com atividade, do mais antigo para o mais recente. */
export function calcularOfensiva(historico: AtividadeDoDia[], hoje: string): Ofensiva {
  const numeroDeHoje = numeroDoDia(hoje)
  let sequencia = 0
  let recorde = 0
  let ultimo = -Infinity
  for (const { dia } of historico) {
    const numero = numeroDoDia(dia)
    sequencia = numero === ultimo + 1 ? sequencia + 1 : 1
    recorde = Math.max(recorde, sequencia)
    ultimo = numero
  }

  return {
    hoje,
    // Quem respondeu ontem ainda tem o dia de hoje para continuar
    atual: ultimo >= numeroDeHoje - 1 ? sequencia : 0,
    recorde,
    respondeuHoje: ultimo === numeroDeHoje,
    dias: historico.filter(({ dia }) => numeroDoDia(dia) > numeroDeHoje - DIAS_NO_MAPA),
  }
}
