/** O que o sorteio precisa saber de cada questão ativa. */
export interface ItemDoCatalogo {
  id: number
  topico: string
  responderam: number
  acertaram: number
}

/**
 * Lista das questões ativas na memória do Worker. O D1 cobra por linha lida: sem ela, cada sorteio leria todas de novo, e
 * uma só pessoa conseguiria gastar a cota do dia.
 * Cada máquina da Cloudflare tem a sua, então uma mudança feita em outra só aparece aqui quando a validade acaba.
 */
export class Catalogo {
  private guardado: { itens: ItemDoCatalogo[]; ate: number } | null = null

  /** Com validade 0, lê sempre. */
  constructor(private readonly validadeMs = 0) {}

  async obter(ler: () => Promise<ItemDoCatalogo[]>): Promise<readonly ItemDoCatalogo[]> {
    if (this.guardado && Date.now() < this.guardado.ate) return this.guardado.itens
    const itens = await ler()
    // Vazia, não vale guardar: a leitura já é barata, e as primeiras questões apareceriam com atraso
    this.guardado = itens.length ? { itens, ate: Date.now() + this.validadeMs } : null
    return itens
  }

  /** Chame depois de mudar as questões. */
  esquecer() {
    this.guardado = null
  }
}
