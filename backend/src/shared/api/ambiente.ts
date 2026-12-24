import type { Dependencias } from '../../dependencias'
import type { Env } from '../../env'

/** O que toda rota encontra no contexto do Hono. */
export type Ambiente = { Bindings: Env; Variables: { deps: Dependencias } }
