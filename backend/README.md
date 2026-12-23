# Backend do app de simulados

Hono + TypeScript no Cloudflare Workers, com banco D1.

## Rodar localmente

    npm install
    npm run db:migrar
    npm run db:exemplo     # opcional: 6 questões de exemplo
    npm run dev            # http://localhost:8787/api/saude

Testes: `npm test`. Tipos: `npm run typecheck`.

## Camadas

| Pasta | Papel | Pode importar |
|---|---|---|
| `src/domain` | Regras e interfaces | nada de fora |
| `src/application` | Casos de uso | `domain` |
| `src/infrastructure` | D1 e login Google | `domain` |
| `src/api` | Rotas HTTP (Hono) | `application`, `domain` |
| `src/composicao.ts` | Liga os casos de uso às implementações | todas |

`test/camadas.test.ts` falha se domain, application ou infrastructure importarem algo proibido.

## Rotas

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

Erros: `{"erro": {"codigo", "mensagem", "detalhes"}}`.

## Regras

- Prova: até 65 questões, no ritmo de 65 em 90 minutos. Cada acerto vale 10 pontos.
- Ranking: só provas com login, 10 questões ou mais e entregues no prazo. Conta a melhor prova de cada dia.
- As constantes ficam em `src/domain/prova.ts`.

## CSV

Separador `,` ou `;`, em UTF-8, até 500 questões e 1 MB por arquivo:

    topico;enunciado;alternativa_a;alternativa_b;alternativa_c;alternativa_d;corretas;explicacao
    Armazenamento;Qual serviço guarda objetos?;Amazon S3;Amazon EBS;Amazon RDS;AWS Lambda;a;O S3 guarda objetos.

Para mais de uma correta, use `a c`. São aceitas alternativas até `alternativa_f`.

## Login com Google

1. No Google Cloud Console, crie um cliente OAuth do tipo "Aplicativo da Web".
2. Cadastre os retornos `http://localhost:8787/api/auth/google/retorno` e `https://SEU-DOMINIO/api/auth/google/retorno`.
3. Copie `.dev.vars.example` para `.dev.vars` e preencha. Quem estiver em `ADMIN_EMAILS` acessa o admin.

## Publicar

    npx wrangler login
    npx wrangler d1 create simulados        # copie o database_id para wrangler.jsonc
    npm run db:migrar:producao
    npx wrangler secret put GOOGLE_CLIENT_ID
    npx wrangler secret put GOOGLE_CLIENT_SECRET
    npx wrangler secret put ADMIN_EMAILS
    npm run deploy
