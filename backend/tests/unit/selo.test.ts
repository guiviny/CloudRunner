import { expect, it } from 'vitest'
import { SeloDeProva } from '../../src/modules/provas/application/selo'
import { Prova } from '../../src/modules/provas/domain/prova'

const prova = Prova.iniciar(null, [1, 42, 999_999], 1_000_000)

it('devolve a mesma prova que foi selada', async () => {
  const selo = new SeloDeProva('segredo')
  const id = await selo.selar(prova)
  expect(await selo.abrir(id)).toMatchObject({ usuarioId: null, questoes: prova.questoes, iniciadaEm: prova.iniciadaEm, expiraEm: prova.expiraEm })
  expect(await selo.abrir(`${id}~x`)).toBeNull()
  expect(await selo.abrir(crypto.randomUUID())).toBeNull()
  expect(await new SeloDeProva('outro').abrir(id)).toBeNull()
})

it('não assina nem confere sem segredo', async () => {
  const id = await new SeloDeProva('segredo').selar(prova)
  await expect(new SeloDeProva('').selar(prova)).rejects.toThrow('GOOGLE_CLIENT_SECRET')
  await expect(new SeloDeProva('').abrir(id)).rejects.toThrow('GOOGLE_CLIENT_SECRET')
})
