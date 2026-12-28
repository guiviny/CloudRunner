import { z } from '@hono/zod-openapi'
import { dataEmMs, inteiro } from '../../../shared/api/schemas'
import { QuestaoDoAdminSchema } from '../../questoes/api/schemas'
import { MAXIMO_DO_COMENTARIO, MOTIVOS } from '../domain/reporte'

const MotivoSchema = z.enum(MOTIVOS)

export const ReportarSchema = z
  .object({
    motivo: MotivoSchema,
    comentario: z.string().max(MAXIMO_DO_COMENTARIO).optional().openapi({ description: 'Obrigatório no motivo "outro"' }),
  })
  .openapi('ReportarRequest')

export const FiltroDeReportesSchema = z.object({ pagina: z.coerce.number().int().positive().default(1) })

export const EncerrarReportesSchema = z
  .object({ reportes: z.array(z.number().int().positive()).min(1).max(1000) })
  .openapi('EncerrarReportesRequest')

export const PaginaDeReportesSchema = z
  .strictObject({
    questoes: z.array(
      z.strictObject({
        questao: QuestaoDoAdminSchema,
        reportes: z
          .array(
            z.strictObject({
              id: inteiro,
              motivo: MotivoSchema,
              comentario: z.string(),
              autor: z.string().openapi({ description: 'Apelido de quem reportou' }),
              criadoEm: dataEmMs('Quando foi enviado'),
            }),
          )
          .openapi({ description: 'Dos mais recentes para os mais antigos' }),
      }),
    ),
    total: inteiro.openapi({ description: 'Quantas questões têm reportes abertos' }),
    pagina: inteiro,
    paginas: inteiro,
  })
  .openapi('PaginaDeReportesResponse')
