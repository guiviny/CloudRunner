import { expect, it } from 'vitest'
import { app, chamar, env, usarBancoLimpo } from '../Common/Ajuda'

usarBancoLimpo()

it('bloqueia formulário vindo de outro site e responde erros em JSON', async () => {
  const r = await app.request('https://app.test/api/auth/sair', {
    method: 'POST', headers: { origin: 'https://mau.test', 'content-type': 'text/plain' }, body: 'x',
  }, env)
  expect(r.status).toBe(403)
  expect((await chamar('GET', '/nada')).corpo.erro.codigo).toBe('nao_encontrado')
})
