import type { Env } from '../../env'
import type { Servicos } from '../../servicos'

/** O que toda rota encontra no contexto do Hono. */
export type Ambiente = { Bindings: Env; Variables: { servicos: Servicos } }
