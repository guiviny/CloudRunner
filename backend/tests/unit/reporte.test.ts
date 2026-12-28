import { expect, it } from 'vitest'
import { MAXIMO_DO_COMENTARIO, Reporte } from '../../src/modules/reportes/domain/reporte'

it('apara o comentário, que é opcional', () => {
  expect(new Reporte({ motivo: 'gabarito' }).comentario).toBe('')
  expect(new Reporte({ motivo: 'escrita', comentario: '  falta um acento \n' }).comentario).toBe('falta um acento')
})

it('exige comentário no motivo "outro"', () => {
  for (const comentario of [undefined, '', '  \n']) expect(() => new Reporte({ motivo: 'outro', comentario })).toThrow('Conte no comentário')
  expect(new Reporte({ motivo: 'outro', comentario: 'imagem' }).comentario).toBe('imagem')
})

it('limita o tamanho do comentário', () => {
  const limite = 'a'.repeat(MAXIMO_DO_COMENTARIO)
  expect(new Reporte({ motivo: 'gabarito', comentario: limite }).comentario).toBe(limite)
  expect(() => new Reporte({ motivo: 'gabarito', comentario: `${limite}a` })).toThrow('até 1000')
})
