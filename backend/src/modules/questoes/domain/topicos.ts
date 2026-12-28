/**
 * Os domínios da prova AWS Certified Cloud Practitioner (CLF-C02), na ordem do guia e com o peso oficial, em porcentagem.
 * São os únicos tópicos aceitos nas questões. Para mudar o nome de um, crie também uma migração, como a 0009.
 */
export const PESOS_DA_PROVA = [
  { topico: 'Conceitos de nuvem', peso: 24 },
  { topico: 'Segurança e conformidade', peso: 30 },
  { topico: 'Tecnologia e serviços em nuvem', peso: 34 },
  { topico: 'Faturamento, preços e suporte', peso: 12 },
]

export type PesoDoTopico = (typeof PESOS_DA_PROVA)[number]

export const TOPICOS: readonly string[] = PESOS_DA_PROVA.map(p => p.topico)

const simplificar = (nome: string) =>
  nome.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase()

const PELO_NOME = new Map(TOPICOS.map(t => [simplificar(t), t]))

/** O nome como está na lista, sem diferenciar maiúsculas, acentos e espaços a mais; null se não existir. */
export const topicoOficial = (nome: string): string | null =>
  // Simplificar pesa em uma importação grande, e quase sempre o nome já vem certo
  TOPICOS.includes(nome) ? nome : (PELO_NOME.get(simplificar(nome)) ?? null)
