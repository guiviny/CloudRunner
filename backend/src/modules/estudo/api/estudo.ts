import { createRoute } from '@hono/zod-openapi'
import { exigirLogin, loginOpcional } from '../../../shared/api/autenticacao'
import { limitarGravacoes, limitarSorteios } from '../../../shared/api/limite'
import { COM_LOGIN, corpoJson, criarRouter, emOrdem, LOGIN_OPCIONAL, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { FiltroDeQuestoesSchema } from '../../questoes/api/schemas'
import { AcertoPorTopicoSchema, CorrecaoSchema, QuestoesErradasSchema, QuestoesSorteadasSchema, ResponderQuestaoSchema, SorteioSchema } from './schemas'

const sortear = createRoute({
  method: 'get',
  path: '/questoes',
  tags: ['Estudo'],
  summary: 'Sorteia questões para estudo, sem gabarito',
  security: LOGIN_OPCIONAL,
  middleware: emOrdem(limitarSorteios, loginOpcional),
  request: { query: SorteioSchema },
  responses: { 200: respostaJson(QuestoesSorteadasSchema), ...respostasDeErro(400, 401, 409, 429) },
})

const listarErradas = createRoute({
  method: 'get',
  path: '/erradas',
  tags: ['Estudo'],
  summary: 'Lista as questões que o aluno errou na última vez, 20 por página, sem gabarito',
  security: COM_LOGIN,
  middleware: exigirLogin,
  request: { query: FiltroDeQuestoesSchema },
  responses: { 200: respostaJson(QuestoesErradasSchema), ...respostasDeErro(400, 401) },
})

const desempenho = createRoute({
  method: 'get',
  path: '/desempenho',
  tags: ['Estudo'],
  summary: 'Acerto do aluno em cada tópico, do menor para o maior',
  security: COM_LOGIN,
  middleware: exigirLogin,
  responses: { 200: respostaJson(AcertoPorTopicoSchema), ...respostasDeErro(401) },
})

const responder = createRoute({
  method: 'post',
  path: '/respostas',
  tags: ['Estudo'],
  summary: 'Corrige uma questão de estudo na hora, menos as da prova que o aluno tem em aberto',
  security: COM_LOGIN,
  middleware: emOrdem(exigirLogin, limitarGravacoes),
  request: { body: corpoJson(ResponderQuestaoSchema) },
  responses: { 200: respostaJson(CorrecaoSchema), ...respostasDeErro(400, 401, 404, 409, 429) },
})

export const estudo = criarRouter()
  .openapi(sortear, async c => {
    const { quantidade, topico, dificuldade, apenas } = c.req.valid('query')
    const questoes = await c.var.servicos.estudo.sortear({
      quantidade,
      topicos: topico,
      dificuldades: dificuldade,
      situacao: apenas,
      usuarioId: c.var.usuario?.id ?? null,
    })
    return c.json({ questoes }, 200)
  })
  .openapi(listarErradas, async c =>
    c.json(await c.var.servicos.estudo.listarErradas(c.var.usuario.id, c.req.valid('query')), 200),
  )
  .openapi(desempenho, async c =>
    c.json({ topicos: await c.var.servicos.estudo.acertoPorTopico(c.var.usuario.id) }, 200),
  )
  .openapi(responder, async c =>
    c.json(await c.var.servicos.estudo.responder(c.req.valid('json'), c.var.usuario.id), 200),
  )
