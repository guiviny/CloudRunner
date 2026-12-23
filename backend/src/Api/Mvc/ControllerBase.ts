import type { Context } from 'hono'
import type { Ambiente } from '#Api/Common/Ambiente'
import type { Usuario } from '#Domain/Entities/Usuario'

export abstract class ControllerBase {
  /** Preenchido por MapearController a cada requisição. */
  contexto!: Context<Ambiente>

  /** Usuário logado, em controllers com @Authorize. */
  protected get usuario(): Usuario {
    const usuario = this.contexto.var.usuario
    if (!usuario) throw new Error('Use @Authorize no controller para acessar o usuário')
    return usuario
  }

  /** Usuário logado ou null, em controllers com @AllowAnonymous. */
  protected get usuarioOpcional(): Usuario | null {
    return this.contexto.var.usuario ?? null
  }

  protected ok(dados: object): Response {
    return this.contexto.json(dados)
  }

  protected criado(dados: object): Response {
    return this.contexto.json(dados, 201)
  }

  protected semConteudo(): Response {
    return this.contexto.body(null, 204)
  }

  protected redirecionar(url: string): Response {
    return this.contexto.redirect(url)
  }
}
