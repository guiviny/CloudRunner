<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/logo-horizontal-cor.svg">
    <img src="docs/imagens/logo-horizontal-preto.svg" alt="CloudRunner" width="360">
  </picture>
</p>

<p align="center">
  Simulados gratuitos, em português, para a certificação AWS Cloud Practitioner (CLF-C02).<br>
  <a href="https://provas.appcloudrunner.workers.dev"><strong>Acessar o site</strong></a> ·
  <a href="https://github.com/guiviny/CloudRunner-Frontend">Código do site</a> ·
  <a href="CONTRIBUTING.md">Como contribuir</a>
</p>

![Página inicial do CloudRunner: uma cidade à noite, acima das nuvens](docs/imagens/inicio.webp)

Este repositório é a **API**: sorteia as questões, corrige as provas e guarda o progresso de cada aluno. A interface fica
em [CloudRunner-Frontend](https://github.com/guiviny/CloudRunner-Frontend).

## O que o CloudRunner faz

- **Prova cronometrada:** até 65 questões, no ritmo e com os pesos da prova oficial.
- **Estudo sem tempo:** correção e explicação na hora, com filtros por tópico, dificuldade e situação.
- **Dificuldade que se ajusta:** ela vem do acerto dos alunos, e o sorteio acompanha o nível de cada um.
- **Progresso:** questões erradas, favoritas, acerto por tópico e dias seguidos de estudo.
- **Ranking:** conta a melhor prova de cada dia e mostra só o apelido.

| Prova contra o relógio | Ranking |
|---|---|
| ![Questão de uma prova em andamento, com o relógio e o mapa das questões](docs/imagens/prova.webp) | ![Tabela do ranking, com posição, apelido e pontos](docs/imagens/ranking.webp) |

| Resultado | Ofensiva |
|---|---|
| ![Resultado de uma prova: 85%, com 17 de 20 certas](docs/imagens/resultado.webp) | ![Doze dias seguidos de estudo e o mapa de atividade do ano](docs/imagens/ofensiva.webp) |

<sub>Telas com dados de demonstração: os nomes, as notas e o ranking são fictícios.</sub>

## Como funciona

```mermaid
flowchart LR
  aluno([Aluno]) --> site["Site<br>React + Worker"]
  site -->|/api| api["API<br>Hono no Workers"]
  api --> banco[("Banco<br>D1")]
  api --> google["Login<br>Google"]
```

| Parte | Tecnologia |
|---|---|
| API | TypeScript, [Hono](https://hono.dev) e Zod, no Cloudflare Workers |
| Banco | Cloudflare D1 (SQLite) |
| Testes | Vitest, com o banco de verdade nos testes das rotas |

## Rodar na sua máquina

Você precisa do Node.js. Não é preciso ter conta na Cloudflare.

```sh
git clone https://github.com/guiviny/CloudRunner.git
cd CloudRunner/backend
npm install
npm run db:migrar
npm run db:exemplo     # 6 questões de exemplo
npm run dev
```

Abra http://localhost:8787/api/docs para ver e testar as rotas.

O banco de questões do site é privado, para não revelar o gabarito. A estrutura do código, as regras e a publicação estão
em [backend/README.md](backend/README.md).

## Contribuir

Correções, ideias, testes e documentação são bem-vindos. Comece pelo [guia de contribuição](CONTRIBUTING.md) ou
[abra uma issue](https://github.com/guiviny/CloudRunner/issues/new/choose).

## Licença

O código é público para estudo e contribuição, mas **não é open source**: usar, republicar ou hospedar fora do projeto
exige autorização. Os termos estão em [LICENSE](LICENSE).

O CloudRunner é um projeto independente, sem vínculo com a AWS.
