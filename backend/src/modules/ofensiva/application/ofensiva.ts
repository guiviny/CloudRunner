import { calcularOfensiva, diaDeBrasilia, type Ofensiva } from '../domain/ofensiva'
import type { RepositorioDeAtividade } from './portas'

export class ServicoDeOfensiva {
  constructor(private readonly repositorio: RepositorioDeAtividade) {}

  async obter(usuarioId: string): Promise<Ofensiva> {
    return calcularOfensiva(await this.repositorio.listar(usuarioId), diaDeBrasilia(Date.now()))
  }

  /** Soma as questões respondidas agora ao dia de hoje. Visitantes não têm ofensiva. */
  async registrar(usuarioId: string | null, quantidade: number): Promise<void> {
    if (!usuarioId || quantidade <= 0) return
    try {
      await this.repositorio.somar(usuarioId, { dia: diaDeBrasilia(Date.now()), respostas: quantidade })
    } catch (e) {
      // Só alimenta a ofensiva: não pode fazer o aluno perder a correção
      console.error('Falha ao registrar atividade', e)
    }
  }
}
