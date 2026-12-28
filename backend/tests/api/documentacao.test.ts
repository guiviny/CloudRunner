import { expect, it } from 'vitest'
import { app, env } from './ajuda'

const abrir = (url: string) => app.request(url, {}, env)
const documento = async () => (await abrir('http://localhost/api/openapi.json')).json<any>()

it('toda rota da API está documentada, com resumo e resposta de sucesso', async () => {
  const doc = await documento()
  const reais = app.routes
    .filter(r => r.method !== 'ALL' && !['/api/docs', '/api/openapi.json'].includes(r.path))
    .map(r => `${r.method} ${r.path.replace(/:(\w+)/g, '{$1}')}`)
  const documentadas = Object.entries<any>(doc.paths).flatMap(([caminho, rotas]) =>
    Object.keys(rotas).map(metodo => `${metodo.toUpperCase()} ${caminho}`),
  )
  expect(documentadas.sort()).toEqual([...new Set(reais)].sort())
  for (const rota of Object.values<any>(doc.paths).flatMap(p => Object.values<any>(p))) {
    expect(rota.summary).toBeTruthy()
    expect(Object.keys(rota.responses).some(s => Number(s) < 400)).toBe(true)
  }
})

it('nenhuma rota de admin responde sem login', async () => {
  const doc = await documento()
  for (const [caminho, rotas] of Object.entries<any>(doc.paths).filter(([c]) => c.startsWith('/api/admin')))
    for (const metodo of Object.keys(rotas)) {
      const r = await app.request(
        `https://app.test${caminho.replace('{id}', '1')}`,
        { method: metodo.toUpperCase(), headers: { origin: 'https://app.test' } },
        env,
      )
      expect(r.status, `${metodo} ${caminho}`).toBe(401)
    }
})

it('gera um OpenAPI sem referências quebradas', async () => {
  const doc = await documento()
  const texto = JSON.stringify(doc)
  for (const [, nome] of texto.matchAll(/"#\/components\/schemas\/(\w+)"/g)) expect(doc.components.schemas).toHaveProperty(nome!)
  for (const [nome, schema] of Object.entries<any>(doc.components.schemas)) expect(schema.type, nome).toBe('object')

  expect(doc.paths['/api/provas/{id}/finalizar'].post).toMatchObject({
    parameters: [{ name: 'id', in: 'path', required: true }],
    requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/FinalizarProvaRequest' } } } },
  })
  expect(Object.keys(doc.paths['/api/admin/questoes'].post.responses)).toEqual(['201', '400', '401', '403'])
  expect(Object.keys(doc.paths['/api/admin/questoes/importar'].post.requestBody.content)).toEqual(['text/csv', 'application/json'])
})

it('só existe no ambiente local', async () => {
  for (const rota of ['docs', 'openapi.json']) {
    expect((await abrir(`http://localhost:8787/api/${rota}`)).status).toBe(200)
    expect((await abrir(`https://app.test/api/${rota}`)).status).toBe(404)
  }
})
