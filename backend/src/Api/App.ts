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

  // Controllers
  app.route('/saude', SaudeController)
  app.route('/topicos', TopicosController)
  app.route('/ranking', RankingController)
  app.route('/estudo', EstudoController)
  app.route('/provas', ProvasController)
  app.route('/auth', AuthController)
  app.route('/eu', ContaController)
  app.route('/admin/questoes', QuestoesController)
  return app
}
