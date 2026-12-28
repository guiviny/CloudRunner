import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import { conta } from './modules/conta/api/conta'
import { equipe } from './modules/equipe/api/equipe'
import { estudo } from './modules/estudo/api/estudo'
import { favoritas } from './modules/favoritas/api/favoritas'
import { ofensiva } from './modules/ofensiva/api/ofensiva'
import { provas } from './modules/provas/api/provas'
import { questoes } from './modules/questoes/api/questoes'
import { topicos } from './modules/questoes/api/topicos'
import { ranking } from './modules/ranking/api/ranking'
import { reportes, reportesDoAdmin } from './modules/reportes/api/reportes'
import type { Env } from './env'
import { Servicos } from './servicos'
import { auth, ehPaginaDeLogin, falhaNoLogin } from './shared/api/auth'
import { semCachePorPadrao } from './shared/api/cache'
import { corpoDoErro, rotaNaoEncontrada, tratarErro } from './shared/api/erros'
import { limitarPorRede } from './shared/api/limite'
import { criarRouter, publicarDocumentacao } from './shared/api/openapi'
import { saude } from './shared/api/saude'

const app = criarRouter()

// Por fora de tudo, para valer também para os erros
app.use(semCachePorPadrao)
// Antes dos demais: o pedido recusado não consulta o banco
app.use('/api/*', limitarPorRede)
app.use(csrf())
app.use(bodyLimit({ maxSize: 1024 * 1024, onError: c => c.json(corpoDoErro('muito_grande', 'Envie no máximo 1 MB'), 413) }))
app.use(async (c, next) => {
  c.set('servicos', new Servicos(c.env))
  await next()
})
app.notFound(rotaNaoEncontrada)
app.onError((e, c) => (ehPaginaDeLogin(c) ? falhaNoLogin(e, c) : tratarErro(e, c)))

app.route('/api/saude', saude)
app.route('/api/topicos', topicos)
app.route('/api/ranking', ranking)
app.route('/api/estudo', estudo)
app.route('/api/favoritas', favoritas)
app.route('/api/reportes', reportes)
app.route('/api/ofensiva', ofensiva)
app.route('/api/provas', provas)
app.route('/api/auth', auth)
app.route('/api/eu', conta)
app.route('/api/admin/questoes', questoes)
app.route('/api/admin/reportes', reportesDoAdmin)
app.route('/api/admin/equipe', equipe)

publicarDocumentacao(app)

export default Object.assign(app, {
  /** Roda no horário definido em "triggers", no wrangler.jsonc. */
  async scheduled(_evento: ScheduledController, env: Env) {
    const { provas, login } = new Servicos(env)
    // Uma falha não impede as outras limpezas
    const limpezas = await Promise.allSettled([
      provas.apagarVencidas(),
      provas.apagarEntregasDeVisitanteVencidas(),
      login.apagarSessoesVencidas(),
    ])
    const falhas = limpezas.flatMap(l => (l.status === 'rejected' ? [l.reason] : []))
    for (const falha of falhas) console.error(falha)
    // Marca a execução como falha no painel da Cloudflare
    if (falhas.length) throw new AggregateError(falhas, `${falhas.length} de ${limpezas.length} limpezas falharam`)
  },
})
