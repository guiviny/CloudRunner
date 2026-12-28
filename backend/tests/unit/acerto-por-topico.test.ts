import { expect, it } from 'vitest'
import { ordenarPorNecessidade } from '../../src/modules/questoes/domain/acerto-por-topico'

const topico = (nome: string, acertos: number, respondidas: number) => ({ topico: nome, questoes: 10, acertos, respondidas })
const nomes = (topicos: ReturnType<typeof topico>[]) => ordenarPorNecessidade(topicos).map(t => t.topico)

it('arredonda a porcentagem e não inventa uma para quem não respondeu', () => {
  const percentual = (acertos: number, respondidas: number) => ordenarPorNecessidade([topico('S3', acertos, respondidas)])[0]!.percentual
  expect([percentual(2, 3), percentual(1, 3), percentual(0, 4), percentual(4, 4), percentual(0, 0)]).toEqual([67, 33, 0, 100, null])
})

it('traz primeiro o menor acerto e, por último, os tópicos sem respostas', () => {
  expect(nomes([topico('Vazio', 0, 0), topico('Bom', 9, 10), topico('Zerado', 0, 2), topico('Médio', 1, 2)])).toEqual([
    'Zerado',
    'Médio',
    'Bom',
    'Vazio',
  ])
})

it('desempata por quantidade de respostas e depois pelo nome', () => {
  expect(nomes([topico('Redes', 1, 2), topico('Custos', 1, 2), topico('Segurança', 5, 10)])).toEqual(['Segurança', 'Custos', 'Redes'])
  expect(nomes([topico('Redes', 0, 0), topico('Área', 0, 0), topico('Custos', 0, 0)])).toEqual(['Área', 'Custos', 'Redes'])
})
