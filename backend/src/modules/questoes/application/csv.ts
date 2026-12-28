import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { DadosDaQuestao } from '../domain/questao'

const OBRIGATORIAS = ['topico', 'enunciado', 'alternativa_a', 'alternativa_b', 'corretas']
const LETRAS = ['a', 'b', 'c', 'd', 'e', 'f']

/**
 * Lê CSV com aspas, quebras de linha dentro do campo e separador "," ou ";" (Excel em português).
 * Copia trechos inteiros, em vez de juntar letra por letra, para um arquivo grande caber no limite de CPU do Worker.
 */
export function lerCsv(texto: string): string[][] {
  texto = texto.replace(/^\uFEFF/, '')
  const fimDoTexto = texto.length
  const procurar = (trecho: string, inicio: number) => {
    const posicao = texto.indexOf(trecho, inicio)
    return posicao < 0 ? fimDoTexto : posicao
  }
  const separador = texto.slice(0, procurar('\n', 0)).includes(';') ? ';' : ','
  const linhas: string[][] = []
  let linha: string[] = []
  // Só procura de novo depois de passar pelo que achou: senão, cada campo poderia percorrer o arquivo inteiro
  let proximoSeparador = -1
  let proximaQuebra = -1
  let i = 0
  // Cada volta lê um campo
  while (true) {
    let campo = ''
    while (true) {
      while (texto[i] === '\r') i++
      // Aspas só abrem no começo do campo; no meio, são texto
      if (campo || texto[i] !== '"') break
      while (true) {
        const aspas = texto.indexOf('"', i + 1)
        if (aspas < 0) throw new ErroDeNegocio('invalido', 'CSV inválido: há aspas que não foram fechadas')
        campo += texto.slice(i + 1, aspas)
        i = aspas + 1
        if (texto[i] !== '"') break
        campo += '"'
      }
    }
    if (proximoSeparador < i) proximoSeparador = procurar(separador, i)
    if (proximaQuebra < i) proximaQuebra = procurar('\n', i)
    const fim = Math.min(proximoSeparador, proximaQuebra)
    const resto = texto.slice(i, fim)
    linha.push(campo + (resto.includes('\r') ? resto.replaceAll('\r', '') : resto))
    i = fim + 1
    if (fim === proximoSeparador && fim < fimDoTexto) continue
    if (linha.some(c => c.trim())) linhas.push(linha)
    if (fim === fimDoTexto) return linhas
    linha = []
  }
}

/** Colunas: topico, enunciado, alternativa_a..alternativa_f, corretas (ex.: "a" ou "a c"), explicacao. */
export function questoesDoCsv(texto: string): DadosDaQuestao[] {
  const [cabecalho, ...linhas] = lerCsv(texto)
  const colunas = (cabecalho ?? []).map(c => c.trim().toLowerCase())
  const faltando = OBRIGATORIAS.filter(c => !colunas.includes(c))
  if (faltando.length) throw new ErroDeNegocio('invalido', `Faltam colunas no CSV: ${faltando.join(', ')}`)

  const posicoes = new Map(colunas.map((c, i) => [c, colunas.indexOf(c)]))
  const erros: string[] = []
  const questoes = linhas.map((linha, i) => {
    const valor = (coluna: string) => linha[posicoes.get(coluna) ?? -1]?.trim() ?? ''
    const alternativas = LETRAS.map(letra => ({ letra, texto: valor(`alternativa_${letra}`) })).filter(a => a.texto)
    const corretas = valor('corretas').toLowerCase().split(/[\s,;|]+/).filter(Boolean)
    // Costuma ser texto com o separador e sem aspas: aceitar cortaria o texto em silêncio
    if (linha.some((campo, c) => !colunas[c] && campo.trim()))
      erros.push(`questão ${i + 1}: há mais campos que colunas; ponha entre aspas os textos que têm o separador`)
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
