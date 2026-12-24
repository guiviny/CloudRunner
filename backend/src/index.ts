import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import { criarDependencias } from './dependencias'
import { conta } from './modules/conta/api/conta'
import { equipe } from './modules/equipe/api/equipe'
import { estudo } from './modules/estudo/api/estudo'
import { provas } from './modules/provas/api/provas'
import { questoes } from './modules/questoes/api/questoes'
import { topicos } from './modules/questoes/api/topicos'
import { ranking } from './modules/ranking/api/ranking'
import { auth } from './shared/api/auth'
import { corpoDoErro, rotaNaoEncontrada, tratarErro } from './shared/api/erros'
import { criarRouter, publicarDocumentacao } from './shared/api/openapi'
import { saude } from './shared/api/saude'

const app = criarRouter()

app.use(csrf())
app.use(bodyLimit({ maxSize: 1024 * 1024, onError: c => c.json(corpoDoErro('muito_grande', 'Envie no máximo 1 MB'), 413) }))
app.use(async (c, next) => {
  c.set('deps', criarDependencias(c.env))
  await next()
})
app.notFound(rotaNaoEncontrada)
app.onError(tratarErro)

app.route('/api/saude', saude)
app.route('/api/topicos', topicos)
app.route('/api/ranking', ranking)
app.route('/api/estudo', estudo)
app.route('/api/provas', provas)
app.route('/api/auth', auth)
app.route('/api/eu', conta)
app.route('/api/admin/questoes', questoes)
app.route('/api/admin/equipe', equipe)

publicarDocumentacao(app)

export default app
