# Backend do app de simulados

Hono + TypeScript no Cloudflare Workers, com banco D1.

## Rodar localmente

    npm install
    npm run db:migrar
    npm run db:exemplo     # opcional: 6 questões de exemplo
    npm run dev            # http://localhost:8787/api/saude

Testes: `npm test`. Tipos: `npm run typecheck`.

## Estrutura

Dividido por módulos. Dentro de cada um, arquitetura limpa com funções e tipos comuns de TypeScript:

    src/
    ├── index.ts          # monta o app e as rotas
    ├── dependencias.ts   # liga os casos de uso ao banco e ao Google
    ├── env.ts            # variáveis e banco do Worker
    ├── modules/
    │   ├── questoes/     # cadastro, CSV, tópicos e sorteio
    │   ├── estudo/       # treino com correção na hora
    │   ├── provas/       # prova com tempo, correção e histórico
    │   ├── ranking/
    │   ├── equipe/       # donos, admins e quem pode o quê
    │   └── conta/        # dados de quem está logado
    └── shared/           # comum a todos: login, sessão, erros e base das rotas
    migrations/           # estrutura do banco
    seeds/                # questões de exemplo
    tests/                # unit (regras) e api (rotas, com banco de verdade)

Cada módulo, e também `shared`, tem só as camadas de que precisa:

| Camada | O que tem | Pode importar |
|---|---|---|
| `domain` | regras puras | nada de fora |
| `application` | casos de uso; `portas.ts` diz o que precisam de fora | `domain` |
| `infrastructure` | implementa as portas: D1 e Google | `application`, `domain` |
| `api` | rotas do Hono e schemas (Zod) | `application`, `domain` |

- As rotas não acessam os repositórios direto: sempre chamam um caso de uso.
- `shared` não importa nenhum módulo. Um módulo só usa outro se isso estiver liberado em `tests/unit/arquitetura.test.ts`,
  que falha se alguma dessas regras for quebrada.

### Criar uma rota

1. Crie `modules/avisos/` e escreva o caso de uso em `application/`. As dependências chegam por parâmetro:

        export async function removerAviso({ avisos }: UsaAvisos, id: number) {
          if (!(await avisos.remover(id))) throw new ErroDeNegocio('nao_encontrado', 'Aviso não encontrado')
        }

2. Descreva a rota e ligue ao caso de uso em `api/`:

        const remover = createRoute({
          method: 'delete',
          path: '/{id}',
          tags: ['Avisos'],
          summary: 'Remove um aviso',
          security: COM_LOGIN,
          middleware: exigirAdmin,
          request: { params: IdSchema },
          responses: { 204: { description: 'Aviso removido' }, ...respostasDeErro(400, 401, 403, 404) },
        })

        export const avisos = criarRouter().openapi(remover, async c => {
          await removerAviso(c.var.deps, c.req.valid('param').id)
          return c.body(null, 204)
        })

3. Se criou uma porta nova, ligue-a em `dependencias.ts`.
4. Registre em `index.ts`: `app.route('/api/admin/avisos', avisos)`.

O acesso vem do `middleware`: `exigirLogin`, `exigirAdmin`, `exigirDono` ou `loginOpcional`, que aceita todos mas
identifica quem estiver logado. **Sem nenhum deles, a rota é pública.**

## Rotas

Com o servidor local ligado:

- http://localhost:8787/api/docs: Swagger, para ver e testar as rotas
- http://localhost:8787/api/openapi.json: a mesma documentação em OpenAPI 3.1, para gerar tipos e clientes

Para gerar os tipos no frontend: `npx openapi-typescript http://localhost:8787/api/openapi.json -o ARQUIVO.ts`.

Os dois endereços só existem no ambiente local. A documentação sai do próprio `createRoute`, então não há nada para
manter à parte. Os testes falham se a API responder algo diferente do declarado.

Resumo:

| Rota | Acesso | Função |
|---|---|---|
| `GET /api/topicos` | público | Tópicos e quantidade de questões |
| `GET /api/estudo/questoes?quantidade=10&topico=S3` | público | Sorteia para estudo (`topico` pode repetir) |
| `POST /api/estudo/respostas` | público | `{questaoId, alternativas}`: corrige na hora |
| `POST /api/provas` | público | `{quantidade, topicos?}`: inicia a prova |
| `POST /api/provas/:id/finalizar` | quem iniciou | `{respostas: [{questaoId, alternativas}]}` |
| `GET /api/ranking` | público | 100 primeiros |
| `GET /api/auth/google` | público | Inicia o login |
| `POST /api/auth/sair` | logado | Encerra a sessão |
| `GET/PATCH/DELETE /api/eu` | logado | Ver conta, mudar `{apelido}`, excluir conta |
| `GET /api/eu/provas` | logado | Histórico |
| `GET/POST /api/admin/questoes` | admin | Listar (`?pagina=&topico=`) e criar |
| `PUT/DELETE /api/admin/questoes/:id` | admin | Editar (gera novo id) e excluir |
| `POST /api/admin/questoes/importar` | admin | Importar CSV (`content-type: text/csv`) |
| `GET/POST /api/admin/equipe` | dono | Listar a equipe e adicionar admin por `{email}` |
| `DELETE /api/admin/equipe/:id` | dono | Remover admin |

Erros: `{"erro": {"codigo", "mensagem", "detalhes"}}`.

## Regras

- Prova: até 65 questões, no ritmo de 65 em 90 minutos. Cada acerto vale 10 pontos.
- Ranking: só provas com login, 10 questões ou mais e entregues no prazo. Conta a melhor prova de cada dia.
- Dificuldade: porcentagem de alunos que acertam a questão. Fácil a partir de 70%, média de 40% a 69%, difícil abaixo disso.
  Conta só a primeira resposta de cada aluno logado, no estudo ou na prova, sem as em branco. Até 5 alunos responderem,
  vem `null`. Editar a questão cria outra versão, e a contagem recomeça.
- O resultado da prova traz a mesma porcentagem em cada questão (`percentualDeAcerto`), sem contar a resposta recém-enviada.
- As constantes ficam em `domain/`, nos módulos: `provas/domain/prova.ts`, `questoes/domain/sorteio.ts` e
  `questoes/domain/dificuldade.ts`.

## Donos e admins

- **Dono:** e-mails em `ADMIN_EMAILS`. Cuida das questões e da equipe, e não pode ser removido pelo painel.
- **Admin:** adicionado por um dono, pelo e-mail Google. Só cuida das questões. O acesso vale assim que a pessoa entra e cai na hora se ela for removida.

Cada questão guarda quem salvou aquela versão (`autor`, na listagem do admin).

## CSV

Separador `,` ou `;`, em UTF-8, até 500 questões e 1 MB por arquivo:

    topico;enunciado;alternativa_a;alternativa_b;alternativa_c;alternativa_d;corretas;explicacao
    Armazenamento;Qual serviço guarda objetos?;Amazon S3;Amazon EBS;Amazon RDS;AWS Lambda;a;O S3 guarda objetos.

Para mais de uma correta, use `a c`. São aceitas alternativas até `alternativa_f`.

## Login com Google

1. No Google Cloud Console, crie um cliente OAuth do tipo "Aplicativo da Web".
2. Cadastre os retornos `http://localhost:8787/api/auth/google/retorno` e `https://SEU-DOMINIO/api/auth/google/retorno`.
3. Copie `.dev.vars.example` para `.dev.vars` e preencha. Quem estiver em `ADMIN_EMAILS` é dono.
   `URL_DO_SITE` diz para onde voltar depois do login.

No primeiro login, o apelido sai do nome da conta Google: "Maria Souza Lima" vira "Maria L.", porque o
ranking é público. O nome completo não é guardado, e o aluno pode trocar o apelido quando quiser.

## Publicar

Este Worker tem só a API. O site é outro projeto, com deploy próprio, e repassa `/api` para cá: publique a API primeiro.
`SEU-DOMINIO`, no login com Google, é o endereço do site.

    npx wrangler login
    npx wrangler d1 create simulados        # copie o database_id para wrangler.jsonc
    npm run db:migrar:producao
    npx wrangler secret put GOOGLE_CLIENT_ID
    npx wrangler secret put GOOGLE_CLIENT_SECRET
    npx wrangler secret put ADMIN_EMAILS
    npm run deploy
