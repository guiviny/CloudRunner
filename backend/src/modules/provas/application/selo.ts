import { Prova } from '../domain/prova'

const texto = new TextEncoder()
const SEPARADOR = '~'

/**
 * A prova de visitante não vai para o banco ao iniciar: o id dela traz as questões e o prazo, com uma assinatura que
 * impede alterá-los. Assim, iniciar não gasta a cota de gravação. Só a entrega grava, uma vez, para a prova não aceitar
 * outras respostas.
 */
export class SeloDeProva {
  constructor(private readonly segredo: string) {}

  async selar({ iniciadaEm, expiraEm, questoes }: Prova): Promise<string> {
    const dados = [iniciadaEm, expiraEm, ...questoes].map(n => n.toString(36)).join('-')
    return `${dados}${SEPARADOR}${paraHex(await crypto.subtle.sign('HMAC', await this.chave(), texto.encode(dados)))}`
  }

  /** Devolve null se o id não for de visitante ou se a assinatura não conferir. */
  async abrir(id: string): Promise<Prova | null> {
    const [dados, assinatura, ...resto] = id.split(SEPARADOR)
    if (!dados || !assinatura || resto.length || !/^[0-9a-f]{64}$/.test(assinatura)) return null
    const bytes = Uint8Array.from(assinatura.match(/../g)!, b => parseInt(b, 16))
    if (!(await crypto.subtle.verify('HMAC', await this.chave(), bytes, texto.encode(dados)))) return null
    const [iniciadaEm, expiraEm, ...questoes] = dados.split('-').map(n => parseInt(n, 36))
    return new Prova({ id, usuarioId: null, iniciadaEm: iniciadaEm!, expiraEm: expiraEm!, questoes, finalizadaEm: null })
  }

  private chave() {
    // Com segredo vazio, qualquer pessoa conseguiria assinar
    if (!this.segredo) throw new Error('Configure GOOGLE_CLIENT_SECRET')
    return crypto.subtle.importKey('raw', texto.encode(`prova-de-visitante:${this.segredo}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
  }
}

const paraHex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
