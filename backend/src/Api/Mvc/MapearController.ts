import { Hono, type MiddlewareHandler } from 'hono'
import type { Ambiente, Servicos } from '#Api/Common/Ambiente'
import { validar } from '#Api/Common/Validacao'
import { exigirAdmin, exigirLogin, loginOpcional } from '#Api/Middlewares/AutenticacaoMiddleware'
import { acaoDe, type Politica, politicaDe, rotaDe } from '#Api/Mvc/Atributos'
import type { ControllerBase } from '#Api/Mvc/ControllerBase'

const PROTECAO: Record<Politica, MiddlewareHandler<Ambiente>[]> = {
  Anonimo: [loginOpcional],
  Logado: [exigirLogin],
  Admin: [exigirLogin, exigirAdmin],
}

/** Cria as rotas do controller. Uma instância nova atende cada requisição, como no ASP.NET. */
export function mapearController<C extends ControllerBase>(
  app: Hono<Ambiente>,
  classe: abstract new (...args: never[]) => C,
  criar: (servicos: Servicos) => C,
): void {
  const base = rotaDe(classe)
  if (!base) throw new Error(`Falta @Route em ${classe.name}`)
  const politica = politicaDe(classe)
  const rotas = new Hono<Ambiente>()

  for (const nome of Object.getOwnPropertyNames(classe.prototype)) {
    const metodo = Object.getOwnPropertyDescriptor(classe.prototype, nome)?.value
    const acao = typeof metodo === 'function' ? acaoDe(metodo) : undefined
    if (!acao) continue

    rotas.on(
      acao.verbo,
      [acao.caminho],
      ...(politica ? PROTECAO[politica] : []),
      ...acao.fontes.map(f => validar(f.alvo, f.schema) as MiddlewareHandler<Ambiente>),
      async c => {
        const controller = criar(c.var.servicos)
        controller.contexto = c
        return metodo.apply(controller, acao.fontes.map(f => c.req.valid(f.alvo as never)))
      },
    )
  }
  app.route(base, rotas)
}
