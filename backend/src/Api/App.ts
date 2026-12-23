import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import type { Env, Servicos, Ambiente } from '#Api/Common/Ambiente'
import { AuthController } from '#Api/Controllers/AuthController'
import { ContaController } from '#Api/Controllers/ContaController'
import { EquipeController } from '#Api/Controllers/EquipeController'
import { EstudoController } from '#Api/Controllers/EstudoController'
import { ProvasController } from '#Api/Controllers/ProvasController'
import { QuestoesController } from '#Api/Controllers/QuestoesController'
import { RankingController } from '#Api/Controllers/RankingController'
import { SaudeController } from '#Api/Controllers/SaudeController'
import { TopicosController } from '#Api/Controllers/TopicosController'
import { erro, rotaNaoEncontrada, tratarErro } from '#Api/Middlewares/ErrosMiddleware'
import { controller, mapearController } from '#Api/Mvc/MapearController'
import { documentacaoRotas } from '#Api/OpenApi/DocumentacaoRotas'

/** Controllers e suas dependências. */
export const controllers = [
  controller(SaudeController, () => new SaudeController()),
  controller(TopicosController, s => new TopicosController(s.estudo)),
  controller(RankingController, s => new RankingController(s.provas)),
  controller(EstudoController, s => new EstudoController(s.estudo)),
  controller(ProvasController, s => new ProvasController(s.provas)),
  controller(AuthController, s => new AuthController(s.contas)),
  controller(ContaController, s => new ContaController(s.contas, s.equipe, s.provas)),
  controller(QuestoesController, s => new QuestoesController(s.questoes)),
  controller(EquipeController, s => new EquipeController(s.equipe)),
]

export function criarApp(montar: (env: Env) => Servicos) {
  const app = new Hono<Ambiente>().basePath('/api')

  // Middlewares
  app.use(csrf())
  app.use(bodyLimit({ maxSize: 1024 * 1024, onError: c => c.json(erro('muito_grande', 'Envie no máximo 1 MB'), 413) }))
  app.use(async (c, next) => {
    c.set('servicos', montar(c.env))
    await next()
  })
  app.notFound(rotaNaoEncontrada)
  app.onError(tratarErro)

  for (const c of controllers) mapearController(app, c)
  app.route('/', documentacaoRotas(controllers))
  return app
}
