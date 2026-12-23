import { Hono, type MiddlewareHandler } from 'hono'
import type { Ambiente, Servicos } from '#Api/Common/Ambiente'
import { validar } from '#Api/Common/Validacao'
import { exigirAdmin, exigirDono, exigirLogin, loginOpcional } from '#Api/Middlewares/AutenticacaoMiddleware'
import { acoesDe, type Classe, type Politica, politicaDe, rotaDe } from '#Api/Mvc/Atributos'
import type { ControllerBase } from '#Api/Mvc/ControllerBase'

const PROTECAO: Record<Politica, MiddlewareHandler<Ambiente>[]> = {
  Anonimo: [loginOpcional],
  Logado: [exigirLogin],
  Admin: [exigirLogin, exigirAdmin],
  Dono: [exigirLogin, exigirDono],
}

export interface RegistroDeController {
  classe: Classe
  criar: (servicos: Servicos) => ControllerBase
}

/** Associa um controller à função que o cria com suas dependências. */
export const controller = <C extends ControllerBase>(
  classe: abstract new (...args: never[]) => C,
  criar: (servicos: Servicos) => C,
): RegistroDeController => ({ classe, criar })

/** Cria as rotas do controller. Uma instância nova atende cada requisição, como no ASP.NET. */
export function mapearController(app: Hono<Ambiente>, { classe, criar }: RegistroDeController): void {
  const base = rotaDe(classe)
  if (!base) throw new Error(`Falta @Route em ${classe.name}`)
  const politica = politicaDe(classe)
  const rotas = new Hono<Ambiente>()

  for (const { metodo, acao } of acoesDe(classe))
    rotas.on(
      acao.verbo,
      [acao.caminho],
      ...(politica ? PROTECAO[politica] : []),
      ...acao.fontes.map(f => validar(f.alvo, f.schema) as MiddlewareHandler<Ambiente>),
      async c => {
        const instancia = criar(c.var.servicos)
        instancia.contexto = c
        return metodo.apply(instancia, acao.fontes.map(f => c.req.valid(f.alvo as never)))
      },
    )
  app.route(base, rotas)
}
