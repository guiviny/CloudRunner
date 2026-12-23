import type { DadosQuestao } from '#Domain/Entities/Questao'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

const OBRIGATORIAS = ['topico', 'enunciado', 'alternativa_a', 'alternativa_b', 'corretas']
const LETRAS = ['a', 'b', 'c', 'd', 'e', 'f']

/** Lê CSV com aspas, quebras de linha dentro do campo e separador "," ou ";" (Excel em português). */
export function lerCsv(texto: string): string[][] {
  texto = texto.replace(/^\uFEFF/, '')
  const cabecalho = texto.split(/\r?\n/, 1)[0]!
  const separador = cabecalho.includes(';') ? ';' : ','
  const linhas: string[][] = []
  let linha: string[] = []
  let campo = ''
  let entreAspas = false
  const fecharLinha = () => {
    linha.push(campo)
    campo = ''
    if (linha.some(c => c.trim())) linhas.push(linha)
    linha = []
  }
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!
    if (entreAspas) {
      if (c !== '"') campo += c
      else if (texto[i + 1] === '"') { campo += '"'; i++ }
      else entreAspas = false
    } else if (c === '"' && !campo) entreAspas = true
    else if (c === separador) { linha.push(campo); campo = '' }
    else if (c === '\n') fecharLinha()
    else if (c !== '\r') campo += c
  }
  if (entreAspas) throw new ErroDeNegocio('invalido', 'CSV inválido: há aspas que não foram fechadas')
  fecharLinha()
  return linhas
}

/** Colunas: topico, enunciado, alternativa_a..alternativa_f, corretas (ex.: "a" ou "a c"), explicacao. */
export function questoesDoCsv(texto: string): DadosQuestao[] {
  const [cabecalho, ...linhas] = lerCsv(texto)
  const colunas = (cabecalho ?? []).map(c => c.trim().toLowerCase())
  const faltando = OBRIGATORIAS.filter(c => !colunas.includes(c))
  if (faltando.length) throw new ErroDeNegocio('invalido', `Faltam colunas no CSV: ${faltando.join(', ')}`)

  const erros: string[] = []
  const questoes = linhas.map((linha, i) => {
    const valor = (coluna: string) => linha[colunas.indexOf(coluna)]?.trim() ?? ''
    const alternativas = LETRAS.map(letra => ({ letra, texto: valor(`alternativa_${letra}`) })).filter(a => a.texto)
    const corretas = valor('corretas').toLowerCase().split(/[\s,;|]+/).filter(Boolean)
    const invalidas = corretas.filter(c => !alternativas.some(a => a.letra === c))
    if (invalidas.length) erros.push(`questão ${i + 1}: não existe a alternativa ${invalidas.join(', ')}`)
    return {
      topico: valor('topico'),
      enunciado: valor('enunciado'),
      explicacao: valor('explicacao'),
      alternativas: alternativas.map(a => ({ texto: a.texto, correta: corretas.includes(a.letra) })),
    }
  })
  if (erros.length) throw new ErroDeNegocio('invalido', 'CSV inválido', erros)
  return questoes
}
