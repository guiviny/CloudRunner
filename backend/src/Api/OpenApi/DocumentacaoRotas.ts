import { Hono, type MiddlewareHandler } from 'hono'
import type { Ambiente } from '#Api/Common/Ambiente'
import { rotaNaoEncontrada } from '#Api/Middlewares/ErrosMiddleware'
import type { RegistroDeController } from '#Api/Mvc/MapearController'
import { gerarOpenApi } from '#Api/OpenApi/GeradorOpenApi'

const CDN = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0'
const PAGINA = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <title>API de simulados</title>
    <link rel="stylesheet" href="${CDN}/swagger-ui.css" crossorigin
      integrity="sha384-z/AtSaOHGn5MJ5auAHXUypohywlIWLBZo1jeGmhdpVIbCnFhxAH92cwdV41oyINc">
  </head>
  <body>
    <div id="swagger"></div>
    <script src="${CDN}/swagger-ui-bundle.js" crossorigin
      integrity="sha384-fUpRgC19yPykTqzdrUbdAg8NTiu16NEKf9U12J+IJWCg8/1mEI8f2+PEIz60Wyd+"></script>
    <script>SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger' })</script>
  </body>
</html>`

/** /api/docs e /api/openapi.json, só no ambiente local: publicadas, respondem 404. */
export function documentacaoRotas(controllers: RegistroDeController[]) {
  return new Hono<Ambiente>()
    .use('/docs', somenteLocal)
    .use('/openapi.json', somenteLocal)
    .get('/docs', c => c.html(PAGINA))
    .get('/openapi.json', c => c.json(gerarOpenApi(controllers.map(x => x.classe))))
}

const somenteLocal: MiddlewareHandler<Ambiente> = async (c, next) => {
  if (!['localhost', '127.0.0.1'].includes(new URL(c.req.url).hostname)) return rotaNaoEncontrada(c)
  await next()
}
