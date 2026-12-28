import { ErroDeNegocio } from '../../../shared/domain/erros'

export const MOTIVOS = ['gabarito', 'enunciado', 'escrita', 'desatualizada', 'outro'] as const
export type Motivo = (typeof MOTIVOS)[number]

export const MAXIMO_DO_COMENTARIO = 1000

/** Problema que um aluno aponta em uma questão. */
export class Reporte {
  readonly motivo: Motivo
  readonly comentario: string

  constructor({ motivo, comentario = '' }: { motivo: Motivo; comentario?: string }) {
    this.motivo = motivo
    this.comentario = comentario.trim()
    if (this.comentario.length > MAXIMO_DO_COMENTARIO)
      throw new ErroDeNegocio('invalido', `O comentário pode ter até ${MAXIMO_DO_COMENTARIO} caracteres`)
    if (motivo === 'outro' && !this.comentario) throw new ErroDeNegocio('invalido', 'Conte no comentário qual é o problema')
  }
}

/** Como a equipe o vê. autor: apelido de quem reportou. */
export interface ReporteAberto {
  id: number
  motivo: Motivo
  comentario: string
  autor: string
  criadoEm: number
}
