import { applyD1Migrations, reset } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'
import { TOPICOS } from '../../src/modules/questoes/domain/topicos'
import { env } from './ajuda'

const CLOUDTRAIL = 'Qual serviço registra as chamadas de API feitas na conta, mostrando quem fez o quê e quando?'

type Caso = [antes: string, enunciado: string, ativa: number, depois: string]

const ate = (numero: string) => env.MIGRACOES.slice(0, env.MIGRACOES.findIndex(m => m.name.startsWith(numero)))

/** Cadastra as questões antes da migração e confere cada uma depois dela. */
async function conferir(antes: typeof env.MIGRACOES, depois: typeof env.MIGRACOES, casos: Caso[]) {
  await applyD1Migrations(env.DB, antes)
  for (const [i, [topico, enunciado, ativa]] of casos.entries())
    await env.DB.prepare(
      `INSERT INTO questoes (id, topico, enunciado, alternativas, corretas, ativa, criada_em) VALUES (?, ?, ?, '[]', '[]', ?, 0)`,
    ).bind(i + 1, topico, enunciado, ativa).run()

  await applyD1Migrations(env.DB, depois)

  const { results } = await env.DB.prepare('SELECT id, topico, ativa FROM questoes ORDER BY id').all<{ topico: string }>()
  expect(results).toEqual(casos.map(([, , ativa, topico], i) => ({ id: i + 1, topico, ativa })))
  return results
}

beforeEach(() => reset())

describe('migrações dos tópicos, também nas desativadas e sem mudar os ids', () => {
  it('0008 troca os nomes livres pelos do guia', async () => {
    await conferir(ate('0008'), ate('0009'), [
      ['Conceitos de nuvem', 'a', 1, 'Conceitos da nuvem'],
      ['Segurança', 'b', 1, 'Segurança, identidade e conformidade'],
      ['Segurança', CLOUDTRAIL, 1, 'Gerenciamento e governança'],
      ['Computação', 'c', 1, 'Computação'],
      ['Armazenamento', 'd', 1, 'Armazenamento'],
      ['Bancos de dados', 'e', 0, 'Banco de dados'],
      ['Redes', 'f', 1, 'Redes e entrega de conteúdo'],
      ['Gerenciamento', 'g', 1, 'Gerenciamento e governança'],
      ['Integração', 'h', 1, 'Integração de aplicações'],
      ['Custos', 'i', 0, 'Cobrança, preços e suporte'],
    ])
  })

  it('0009 junta tudo nos 4 domínios e move as que estavam no domínio errado', async () => {
    const [CONCEITOS, SEGURANCA, TECNOLOGIA, FATURAMENTO] = TOPICOS as [string, string, string, string]
    const tecnicos = [
      'Computação', 'Armazenamento', 'Banco de dados', 'Redes e entrega de conteúdo', 'Gerenciamento e governança',
      'Integração de aplicações', 'IA, machine learning e analytics', 'Migração e transferência', 'Outros serviços',
    ]
    await conferir(ate('0009'), env.MIGRACOES, [
      ['Conceitos da nuvem', 'a', 1, CONCEITOS],
      ['Segurança, identidade e conformidade', 'b', 0, SEGURANCA],
      ['Cobrança, preços e suporte', 'c', 1, FATURAMENTO],
      ...tecnicos.map((t, i): Caso => [t, `técnica ${i}`, i % 2, TECNOLOGIA]),
      ['Gerenciamento e governança', CLOUDTRAIL, 1, SEGURANCA],
      ['Gerenciamento e governança', 'O que o AWS Health Dashboard oferece? (escolha duas)', 1, FATURAMENTO],
      ['Conceitos da nuvem', 'O que é uma zona de disponibilidade?', 0, TECNOLOGIA],
      [
        'Segurança, identidade e conformidade',
        'Uma empresa deseja proteger suas informações, seus sistemas e seus ativos na Nuvem AWS enquanto avalia e reduz riscos. Qual pilar do AWS Well-Architected Framework corresponde a essas metas?',
        1,
        CONCEITOS,
      ],
    ])
  })
})
