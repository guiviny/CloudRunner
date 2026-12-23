import { expect, it } from 'vitest'
import { controllers } from '#Api/App'
import { acoesDe } from '#Api/Mvc/Atributos'
import { app, env } from '../Common/Ajuda'

const abrir = (url: string) => app.request(url, {}, env)

it('toda rota tem resumo e resposta de sucesso declarada', () => {
  const faltando = controllers.flatMap(({ classe }) =>
    acoesDe(classe)
      .filter(({ documentacao: d }) => !d?.resumo || ![...d.respostas.keys()].some(s => s < 400))
      .map(({ nome }) => `${classe.name}.${nome}`),
  )
  expect(faltando).toEqual([])
})

it('gera um OpenAPI com todas as rotas e sem referências quebradas', async () => {
  const texto = await (await abrir('http://localhost/api/openapi.json')).text()
  const doc = JSON.parse(texto)
  const rotas = Object.values<object>(doc.paths).flatMap(p => Object.keys(p))
  expect(rotas).toHaveLength(controllers.flatMap(c => acoesDe(c.classe)).length)
  for (const [, nome] of texto.matchAll(/"#\/components\/schemas\/(\w+)"/g)) expect(doc.components.schemas).toHaveProperty(nome!)
  for (const [nome, schema] of Object.entries<any>(doc.components.schemas)) expect(schema.type, nome).toBe('object')

  expect(doc.paths['/api/provas/{id}/finalizar'].post).toMatchObject({
    parameters: [{ name: 'id', in: 'path', required: true }],
    requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/FinalizarProvaRequest' } } } },
  })
  expect(Object.keys(doc.paths['/api/admin/questoes'].post.responses)).toEqual(['201', '400', '401', '403'])
  expect(doc.paths['/api/admin/questoes/importar'].post.requestBody.content).toHaveProperty('text/csv')
})

it('só existe no ambiente local', async () => {
  for (const rota of ['docs', 'openapi.json']) {
    expect((await abrir(`http://localhost:8787/api/${rota}`)).status).toBe(200)
    expect((await abrir(`https://app.test/api/${rota}`)).status).toBe(404)
  }
})
