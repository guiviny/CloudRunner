import { z } from '@hono/zod-openapi'
import { inteiro } from '../../../shared/api/schemas'
import { DIFICULDADES, MINIMO_DE_ALUNOS } from '../domain/dificuldade'
import { LIMITES_DE_TEXTO } from '../domain/questao'

export const listaDeTopicos = z.array(z.string().min(1).max(100)).max(50)

export const AlternativaSchema = z
  .strictObject({ id: z.string().openapi({ examples: ['a'] }), texto: z.string() })
  .openapi('AlternativaResponse')

export const PercentualDeAcertoSchema = inteiro
  .max(100)
  .nullable()
  .openapi({ description: `Porcentagem de alunos que acertam; null até ${MINIMO_DE_ALUNOS} alunos responderem` })

const DificuldadeSchema = z
  .enum(DIFICULDADES)
  .openapi({ description: `Pela porcentagem de alunos que acertam; media até ${MINIMO_DE_ALUNOS} alunos responderem` })

/** Questão como o aluno a vê, no estudo e na prova. */
export const QuestaoPublicaSchema = z
  .strictObject({
    id: inteiro,
    topico: z.string(),
    enunciado: z.string(),
    alternativas: z.array(AlternativaSchema).openapi({ description: 'Já embaralhadas; mostre nesta ordem' }),
    quantidadeCorretas: inteiro.openapi({ description: 'Acima de 1, a questão pede mais de uma resposta' }),
    dificuldade: DificuldadeSchema,
  })
  .openapi('QuestaoPublicaResponse')

export const RespostaSchema = z.object({
  questaoId: z.number().int().positive(),
  alternativas: z.array(z.string().length(1)).max(6),
})

export const TopicosSchema = z
  .strictObject({ topicos: z.array(z.strictObject({ topico: z.string(), peso: inteiro.openapi({ description: 'Parte da prova real, em porcentagem' }), questoes: inteiro })) })
  .openapi('TopicosResponse')

export const TopicosPermitidosSchema = z.strictObject({ topicos: z.array(z.string()) }).openapi('TopicosPermitidosResponse')

export const FiltroDeQuestoesSchema = z.object({
  pagina: z.coerce.number().int().positive().default(1),
  topico: z.string().optional(),
})

export const SalvarQuestaoSchema = z
  .object({
    topico: z.string().max(100).openapi({ description: 'Um dos nomes de GET /api/admin/questoes/topicos' }),
    enunciado: z.string().max(LIMITES_DE_TEXTO.enunciado),
    alternativas: z.array(z.object({ texto: z.string().max(LIMITES_DE_TEXTO.alternativa), correta: z.boolean() })),
    explicacao: z.string().max(LIMITES_DE_TEXTO.explicacao).optional(),
  })
  .openapi('SalvarQuestaoRequest')

/** Arquivo JSON: uma lista de questões, no mesmo formato do cadastro. */
export const ImportarQuestoesSchema = z.array(SalvarQuestaoSchema)

/** Questão como a equipe a vê, com gabarito. */
export const QuestaoDoAdminSchema = z.strictObject({
  id: inteiro,
  topico: z.string(),
  enunciado: z.string(),
  alternativas: z.array(AlternativaSchema),
  corretas: z.array(z.string()),
  explicacao: z.string(),
  percentualDeAcerto: PercentualDeAcertoSchema,
  dificuldade: DificuldadeSchema,
})

export const PaginaDeQuestoesSchema = z
  .strictObject({
    questoes: z.array(
      QuestaoDoAdminSchema.extend({
        autor: z.string().nullable().openapi({ description: 'Apelido de quem salvou esta versão; null se desconhecido' }),
      }),
    ),
    total: inteiro,
    pagina: inteiro,
    paginas: inteiro,
  })
  .openapi('PaginaDeQuestoesResponse')

export const QuestaoSalvaSchema = z.strictObject({ id: inteiro }).openapi('QuestaoSalvaResponse')

export const ImportacaoSchema = z.strictObject({ importadas: inteiro }).openapi('ImportacaoResponse')
