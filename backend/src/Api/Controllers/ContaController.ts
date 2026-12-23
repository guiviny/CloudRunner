import { apagarSessao } from '#Api/Common/CookieDeSessao'
import { Authorize, FromBody, HttpDelete, HttpGet, HttpPatch, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { AtualizarApelidoRequest } from '#Api/Requests/ContaRequests'
import type { ContaService } from '#Application/Services/ContaService'
import type { ProvaService } from '#Application/Services/ProvaService'

@Route('/eu')
@Authorize()
export class ContaController extends ControllerBase {
  constructor(
    private readonly contas: ContaService,
    private readonly provas: ProvaService,
  ) {
    super()
  }

  @HttpGet()
  obter() {
    const { email, apelido } = this.usuario
    return this.ok({ email, apelido, admin: this.contas.ehAdmin(this.usuario) })
  }

  @HttpPatch('/', FromBody(AtualizarApelidoRequest))
  async atualizarApelido({ apelido }: AtualizarApelidoRequest) {
    return this.ok({ apelido: await this.contas.mudarApelido(this.usuario, apelido) })
  }

  @HttpDelete()
  async excluir() {
    await this.contas.excluir(this.usuario)
    apagarSessao(this.contexto)
    return this.semConteudo()
  }

  @HttpGet('/provas')
  async historico() {
    return this.ok({ provas: await this.provas.historico(this.usuario.id) })
  }
}
