import { HttpGet, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'

@Route('/saude')
export class SaudeController extends ControllerBase {
  @HttpGet()
  verificar() {
    return this.ok({ ok: true })
  }
}
