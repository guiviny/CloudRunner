# Backend do app de simulados

Hono + TypeScript no Cloudflare Workers, com banco D1.

## Rodar localmente

    npm install
    npm run db:migrar
    npm run db:exemplo     # opcional: 6 questões de exemplo
    npm run dev            # http://localhost:8787/api/saude

Testes: `npm test`. Tipos: `npm run typecheck`.

## Estrutura

Segue o padrão de uma solução ASP.NET com Clean Architecture:

    src/
    ├── Api/                      # HTTP: único lugar que usa Hono
    │   ├── Program.ts            # entrada do Worker
    │   ├── App.ts                # middlewares e controllers
    │   ├── Controllers/          # classes com @Route, @HttpGet, @Authorize
    │   ├── Mvc/                  # ControllerBase e os decorators
    │   ├── Requests/             # formato e validação dos dados recebidos
    │   ├── Responses/            # formato das respostas, para o Swagger
    │   ├── OpenApi/              # gera o Swagger
    │   ├── Middlewares/          # login, admin e tratamento de erros
    │   ├── Extensions/           # injeção de dependência
    │   └── Common/
    ├── Application/              # casos de uso
    │   ├── Services/
    │   ├── Interfaces/
    │   ├── DTOs/
    │   └── Common/
    ├── Domain/                   # regras de negócio, sem dependências
    │   ├── Entities/             # classes com as regras
    │   ├── ValueObjects/
    │   ├── Interfaces/           # contratos dos repositórios
    │   ├── Constants/
    │   ├── Exceptions/
    │   └── Common/
    └── Infrastructure/           # implementações
        ├── Auth/
        └── Data/                 # Repositories, Migrations e Seeds
    tests/
    ├── UnitTests/
    ├── IntegrationTests/
    └── ArchitectureTests/

| Camada | Pode importar |
|---|---|
| `Domain` | nada de fora |
| `Application` | `Domain` |
| `Infrastructure` | `Application`, `Domain` |
| `Api` | todas |

`tests/ArchitectureTests` falha se essas regras forem quebradas. Os imports usam o
nome da camada, como um `using`: `import { ProvaService } from '#Application/Services/ProvaService'`.
Os atalhos ficam em `imports`, no `package.json`.

### Criar um controller

    @Route('/avisos')
    @Authorize('Admin')
    export class AvisosController extends ControllerBase {
      constructor(private readonly avisos: AvisoService) {
        super()
      }

      @HttpPut('/:id', FromRoute(IdRequest), FromBody(SalvarAvisoRequest))
      @EndpointSummary('Edita um aviso')
      @Produces(200, AvisoResponse)
      @Produces(404)
      async editar({ id }: IdRequest, dados: SalvarAvisoRequest) {
        return this.ok(await this.avisos.editar(id, dados))
      }
    }

Depois, registre em `src/Api/App.ts` com `mapearController`.

- As fontes (`FromRoute`, `FromQuery`, `FromBody`) seguem a ordem dos parâmetros. Os dados chegam validados, e o TypeScript acusa tipos trocados.
- `@Authorize()` exige login, `@Authorize('Admin')` exige administrador e `@Authorize('Dono')` exige dono. `@AllowAnonymous()` aceita todos, mas identifica quem estiver logado. **Sem nenhum deles, a rota é pública.**

## Rotas

Com o servidor local ligado:

- http://localhost:8787/api/docs: Swagger, para ver e testar as rotas
- http://localhost:8787/api/openapi.json: a mesma documentação em OpenAPI 3.1, para gerar tipos e clientes

Para gerar os tipos no frontend: `npx openapi-typescript http://localhost:8787/api/openapi.json -o ARQUIVO.ts`.

Os dois endereços só existem no ambiente local. A documentação sai dos controllers: `@EndpointSummary`
descreve a rota, `@Produces` declara cada resposta e os `Requests` definem a entrada. Os erros 400, 401 e 403
de validação e login entram sozinhos. Os testes falham se a API responder algo diferente do declarado.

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
- As constantes ficam em `src/Domain/Constants/RegrasDaProva.ts`.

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

No primeiro login, o apelido sai do nome da conta Google: "Maria Souza Lima" vira "Maria L.", porque o
ranking é público. O nome completo não é guardado, e o aluno pode trocar o apelido quando quiser.

## Publicar

    npx wrangler login
    npx wrangler d1 create simulados        # copie o database_id para wrangler.jsonc
    npm run db:migrar:producao
    npx wrangler secret put GOOGLE_CLIENT_ID
    npx wrangler secret put GOOGLE_CLIENT_SECRET
    npx wrangler secret put ADMIN_EMAILS
    npm run deploy
