import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import type { Env, Servicos, Ambiente } from '#Api/Common/Ambiente'
import { AuthController } from '#Api/Controllers/AuthController'
import { ContaController } from '#Api/Controllers/ContaController'
import { EstudoController } from '#Api/Controllers/EstudoController'
import { ProvasController } from '#Api/Controllers/ProvasController'
import { QuestoesController } from '#Api/Controllers/QuestoesController'
import { RankingController } from '#Api/Controllers/RankingController'
import { SaudeController } from '#Api/Controllers/SaudeController'
import { TopicosController } from '#Api/Controllers/TopicosController'
import { erro, rotaNaoEncontrada, tratarErro } from '#Api/Middlewares/ErrosMiddleware'
import { mapearController } from '#Api/Mvc/MapearController'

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

  // Controllers e suas dependências
  mapearController(app, SaudeController, () => new SaudeController())
  mapearController(app, TopicosController, s => new TopicosController(s.estudo))
  mapearController(app, RankingController, s => new RankingController(s.provas))
  mapearController(app, EstudoController, s => new EstudoController(s.estudo))
  mapearController(app, ProvasController, s => new ProvasController(s.provas))
  mapearController(app, AuthController, s => new AuthController(s.contas))
  mapearController(app, ContaController, s => new ContaController(s.contas, s.provas))
  mapearController(app, QuestoesController, s => new QuestoesController(s.questoes))
  return app
}
