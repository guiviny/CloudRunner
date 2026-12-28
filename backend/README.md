# Backend do app de simulados

Hono + TypeScript no Cloudflare Workers, com banco D1.

## Rodar localmente

    npm install
    npm run db:migrar      # repita quando houver migração nova
    npm run db:exemplo     # opcional: 6 questões de exemplo
    npm run dev            # http://localhost:8787/api/saude

Testes: `npm test`. Tipos: `npm run typecheck`.

## Estrutura

Dividido por módulos. Dentro de cada um, arquitetura limpa com orientação a objetos:

    src/
    ├── index.ts          # monta o app e as rotas
    ├── servicos.ts       # monta os serviços, ligando-os ao banco e ao Google
    ├── env.ts            # variáveis e banco do Worker
    ├── modules/
    │   ├── questoes/     # cadastro, importação, tópicos e sorteio
    │   ├── estudo/       # treino com filtros e correção na hora
    │   ├── favoritas/    # questões marcadas para rever
    │   ├── reportes/     # problemas que os alunos apontam nas questões
    │   ├── ofensiva/     # dias seguidos de estudo e mapa de atividade
    │   ├── provas/       # prova com tempo, correção e histórico
    │   ├── ranking/
    │   ├── equipe/       # donos, admins e quem pode o quê
    │   └── conta/        # dados de quem está logado
    └── shared/           # comum a todos: login, sessão, erros e base das rotas
    migrations/           # estrutura do banco
    scripts/              # troca de todas as questões de uma vez
    seeds/                # questões de exemplo; os CSVs daqui ficam fora do Git
    tests/                # unit (regras) e api (rotas, com banco de verdade)

Cada módulo, e também `shared`, tem só as camadas de que precisa:

| Camada | O que tem | Pode importar |
|---|---|---|
| `domain` | entidades e regras puras, como `Prova` e `Questao` | nada de fora |
| `application` | serviços, com um método por caso de uso; `portas.ts` diz o que precisam de fora | `domain` |
| `infrastructure` | implementa as portas: D1 e Google | `application`, `domain` |
| `api` | rotas do Hono e schemas (Zod) | `application`, `domain` |

- As rotas não acessam os repositórios: só recebem os serviços, em `c.var.servicos`.
- Dados sem regra continuam como `interface`, e contas sem estado (CSV, embaralhar, tokens), como funções.
- `shared` não importa nenhum módulo. Um módulo só usa outro se isso estiver liberado em `tests/unit/arquitetura.test.ts`,
  que falha se alguma dessas regras for quebrada.

### Criar uma rota

1. Crie `modules/avisos/` e escreva o serviço em `application/`. O repositório chega pelo construtor:

        export class ServicoDeAvisos {
          constructor(private readonly repositorio: RepositorioDeAvisos) {}

          async remover(id: number): Promise<void> {
            if (!(await this.repositorio.remover(id))) throw new ErroDeNegocio('nao_encontrado', 'Aviso não encontrado')
          }
        }

2. Descreva a rota e ligue ao serviço em `api/`:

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
          await c.var.servicos.avisos.remover(c.req.valid('param').id)
          return c.body(null, 204)
        })

3. Implemente o repositório em `infrastructure/` e monte o serviço em `servicos.ts`.
4. Registre em `index.ts`: `app.route('/api/admin/avisos', avisos)`.

O acesso vem do `middleware`: `exigirLogin`, `exigirAdmin`, `exigirDono` ou `loginOpcional`, que aceita todos mas
identifica quem estiver logado. **Sem nenhum deles, a rota é pública.**

### Criar um tipo de questão

Hoje só existe `QuestaoDeMultiplaEscolha`. Cada tipo é uma subclasse de `Questao`, e a prova e o estudo corrigem
qualquer uma pelo método `acertou`. Para outro tipo:

1. Crie a subclasse em `questoes/domain/`.
2. Crie uma migração com a coluna do tipo em `questoes` e inclua-a em `questoes-d1.ts`, na leitura e na gravação.
3. Escolha a classe pelo tipo em `questoes/domain/fabrica.ts`.
4. Aceite e devolva o tipo nos schemas de `api/` e, se for o caso, na importação.

As respostas e o gabarito são listas de letras. Um tipo que não caiba nisso, como o dissertativo, exige mudar também
`Resposta`, `corretas` e os schemas, o que afeta o site.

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
| `GET /api/topicos` | público | Tópicos com questões ativas, com o peso na prova e a quantidade em cada um |
| `GET /api/estudo/questoes?quantidade=10` | público | Sorteia para estudo. Filtros: `topico`, `dificuldade` e `apenas` (este, só logado) |
| `POST /api/estudo/respostas` | logado | `{questaoId, alternativas}`: corrige na hora |
| `GET /api/estudo/erradas?pagina=&topico=` | logado | Questões que o aluno errou, sem gabarito |
| `GET /api/estudo/desempenho` | logado | Porcentagem de acerto em cada tópico |
| `GET /api/favoritas` | logado | Questões favoritas |
| `PUT/DELETE /api/favoritas/:id` | logado | Marcar e desmarcar uma questão |
| `GET /api/ofensiva` | logado | Dias seguidos de estudo, recorde e respostas por dia nas últimas 53 semanas |
| `POST /api/provas` | público | `{quantidade, topicos?}`: inicia a prova |
| `POST /api/provas/:id/finalizar` | quem iniciou | `{respostas: [{questaoId, alternativas}]}`: aceita uma só entrega |
| `GET /api/ranking` | público | 100 primeiros |
| `GET /api/auth/google` | público | Inicia o login |
| `POST /api/auth/sair` | logado | Encerra a sessão |
| `GET/PATCH/DELETE /api/eu` | logado | Ver conta, mudar `{apelido}`, excluir conta |
| `GET /api/eu/provas` | logado | Histórico |
| `GET/POST /api/admin/questoes` | admin | Listar (`?pagina=&topico=`) e criar |
| `GET /api/admin/questoes/topicos` | admin | Tópicos que uma questão pode ter |
| `PUT/DELETE /api/admin/questoes/:id` | admin | Editar (gera novo id) e excluir |
| `POST /api/admin/questoes/importar` | admin | Importar CSV (`text/csv`) ou JSON (`application/json`), conforme o `content-type` |
| `GET/POST /api/admin/equipe` | dono | Listar a equipe e adicionar admin por `{email}` |
| `DELETE /api/admin/equipe/:id` | dono | Remover admin |

Erros: `{"erro": {"codigo", "mensagem", "detalhes"}}`.

## Regras

- Prova: até 65 questões, no ritmo de 65 em 90 minutos. Cada acerto vale 10 pontos na fácil, 15 na média e 20 na difícil,
  pela dificuldade no momento da entrega.
- Tópicos: a lista é fixa, em `questoes/domain/topicos.ts`, e são os 4 domínios da prova AWS Certified Cloud Practitioner
  (CLF-C02). Cadastro, edição e importação recusam outros nomes, mas aceitam diferenças de maiúsculas e acentos. O aluno só vê
  os que têm questões ativas. Para incluir um, basta acrescentá-lo à lista; para renomear, crie também uma migração, como a 0009.
  Na dúvida sobre o tópico de uma questão, vale o domínio do guia: monitoramento e auditoria (CloudWatch, CloudTrail e Config) são
  Segurança; opções de compra do EC2, Faturamento; regiões, zonas de disponibilidade e segurança da VPC, Tecnologia.
- Sorteio da prova: com todos os tópicos, segue os pesos do
  [guia oficial](https://docs.aws.amazon.com/pt_br/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html):
  Conceitos de nuvem 24%, Segurança e conformidade 30%, Tecnologia e serviços em nuvem 34% e Faturamento, preços e suporte 12%.
  Se faltarem questões em um tópico, os outros completam.
  Com tópicos escolhidos, a divisão é igual entre eles, como no estudo, em qualquer nível do aluno.
  - Para quem está logado, as questões que ele nunca respondeu, no estudo ou na prova, vêm primeiro; as já respondidas só
    completam a quantidade. Os pesos valem mais: uma já respondida pode entrar mesmo havendo inéditas em outro tópico.
    Em branco não conta como resposta.
- Ranking: só provas com login, 10 questões ou mais e entregues no prazo. Conta a melhor prova de cada dia.
  - Os totais ficam prontos nas tabelas `melhores_do_dia` e `ranking`, atualizadas por gatilhos do banco quando a prova é
    entregue e quando o apelido muda. Mexer à mão em uma prova já entregue não os corrige.
- Gabarito protegido: enquanto o aluno tem uma prova em aberto, o estudo não sorteia nem corrige as questões dela (409).
  Por isso, responder no estudo exige login. Vale para todas as versões de uma questão editada, ligadas pela coluna `origem`;
  as editadas antes da migração 0011 não têm essa ligação. Se ele entregar outra prova com alguma questão em comum depois de iniciar
  esta, esta não vale para o ranking, porque o resultado da outra mostrou o gabarito.
  A prova iniciada sem login devolve só a nota, com `questoes` vazio, mesmo se a pessoa entrar antes de entregar.
- Início de provas: até 5 por minuto e 20 em 24 horas por conta, entregues ou não; acima disso, 429. A contagem é feita no banco. Antes dela, um
  limite aproximado da Cloudflare barra parte dos excessos.
- Toda a API: até 300 pedidos por minuto por rede, com ou sem login; acima disso, 429. A contagem é a aproximada da
  Cloudflare, e vários visitantes na mesma rede dividem o teto.
- Sorteios, no estudo e no início de provas: até 60 por minuto por rede.
- Respostas do estudo, favoritas e reportes: até 60 por minuto por conta, somados.
- Esses limites só contêm rajadas e também são aproximados. Nenhum garante a cota diária do plano Free: 100 mil pedidos,
  5 milhões de linhas lidas e 100 mil gravadas.
- Linhas lidas: a lista das questões ativas, com o acerto de cada uma, fica 1 minuto na memória do Worker, e o sorteio lê só as
  respostas do aluno e as questões escolhidas. O ranking lê 100. Quem garante são os testes em `tests/api/linhas-lidas.test.ts`.
  Por isso, uma questão nova, editada ou desativada pode levar 1 minuto para mudar no sorteio.
- Cache: a Cloudflare guarda os tópicos e o ranking por 1 minuto, então uma mudança pode demorar esse tempo para aparecer.
  O cache não diferencia usuários: **nunca chame `guardarPorUmMinuto` em uma rota que dependa de quem está logado.**
  As outras respostas, e todos os erros, saem com `private, no-store`.
  Essas duas rotas recusam qualquer parâmetro (400): cada endereço diferente teria a própria cópia e consultaria o banco.
- Visitantes: até 3 provas em 24 horas por navegador, contadas em um cookie. Uma janela anônima zera a conta. A prova deles não é gravada ao iniciar: o `id` traz as questões e o prazo, assinados com
  `GOOGLE_CLIENT_SECRET`. Sem esse segredo, visitantes não conseguem iniciar provas, e trocá-lo invalida as que
  estiverem em andamento.
  - Vale um só conjunto de respostas: outras, depois, respondem 409, porque trocar uma letra por vez revelaria o gabarito.
    Reenviar as mesmas, em qualquer ordem, devolve a mesma nota, para o caso de a conexão cair.
  - A entrega grava uma linha em `entregas_de_visitante`, só com hashes, os pontos e o prazo. O reenvio não grava nada.
- Limpeza diária, às 4h de Brasília: um dia depois do prazo, saem as provas com login que não foram entregues e os registros
  de entrega dos visitantes, cujas provas deixam de ser aceitas nesse mesmo momento. Saem também as sessões vencidas. As
  provas entregues com login ficam no histórico. Se uma das limpezas falhar, as outras continuam, e a execução aparece como erro.
- Dificuldade: toda questão começa média. Quando 3 alunos respondem, passa a valer a porcentagem dos que acertam: fácil a
  partir de 70%, média de 40% a 69%, difícil abaixo disso. Conta só a primeira resposta de cada aluno logado, no estudo ou na
  prova, sem as em branco. Editar a questão cria outra versão, que volta a ser média.
- Nível do aluno (`nivel`, em `GET /api/eu`): acertos sobre o total das últimas 5 provas que valeram para o ranking. Quanto
  mais alto, mais questões difíceis na prova. Sem nenhuma prova dessas, ou sem login, o sorteio ignora a dificuldade.

  | Nível | Acerto recente | Fáceis | Médias | Difíceis |
  |---|---|---|---|---|
  | `iniciante` | até 49% | 50% | 40% | 10% |
  | `intermediario` | 50% a 69% | 30% | 45% | 25% |
  | `avancado` | 70% a 84% | 15% | 45% | 40% |
  | `especialista` | 85% ou mais | 5% | 35% | 60% |

  É uma meta: valem antes os pesos da prova e as inéditas e, se faltarem questões de uma dificuldade, as outras completam.
- O resultado da prova traz a mesma porcentagem em cada questão (`percentualDeAcerto`), sem contar a resposta recém-enviada.
- Filtros do estudo: `topico` e `dificuldade` (`facil`, `media` ou `dificil`) podem repetir, e `apenas` aceita um valor.
  A questão precisa atender a todos. Se nenhuma atender, a lista vem vazia. As questões com poucas respostas entram como `media`.
  - `apenas=erradas`: a última resposta do aluno, no estudo ou na prova, foi errada. Acertar depois tira a questão da lista.
    Para listar em vez de sortear, `GET /api/estudo/erradas` traz as mesmas questões, em páginas.
  - `apenas=ineditas`: o aluno nunca respondeu. Em branco não conta como resposta.
  - `apenas=favoritas`: as que o aluno marcou.
- Acerto por tópico: cada questão ativa conta uma vez, pela resposta mais recente do aluno, no estudo ou na prova, sem as em
  branco. O menor acerto vem primeiro, e os tópicos sem respostas vêm no fim, com `percentual` `null`.
- Ofensiva: dias seguidos em que o aluno logado respondeu ao menos uma questão, no estudo ou na prova. O dia é o de
  Brasília, e a prova conta no dia da entrega. Em branco não conta, e refazer uma questão conta de novo. A sequência só
  zera depois de um dia inteiro sem responder: até o fim de hoje, a de ontem continua valendo.
  - Os dias anteriores à migração 0006 vêm só das provas entregues, contando os acertos. O estudo antigo não tinha data.
- Editar uma questão mantém as favoritas, mas a versão nova volta a ser inédita para todos.
- Reportes: quem está logado pode apontar um problema na questão, com motivo e comentário, que só é obrigatório em "outro".
  Vale um por aluno em cada versão da questão: reenviar substitui o anterior e, se a equipe já o encerrou, responde 409.
  Editar ou desativar a questão encerra os reportes dela. A equipe vê o apelido de quem reportou, nunca o e-mail.
- Excluir a conta apaga as respostas, as favoritas, os reportes e a ofensiva.
- As constantes ficam em `domain/`, nos módulos: `provas/domain/prova.ts`, `provas/domain/nivel.ts`, `questoes/domain/sorteio.ts`,
  `questoes/domain/dificuldade.ts`, `reportes/domain/reporte.ts` e `ofensiva/domain/ofensiva.ts`.

## Donos e admins

- **Dono:** e-mails em `ADMIN_EMAILS`. Cuida das questões e da equipe, e não pode ser removido pelo painel.
- **Admin:** adicionado por um dono, pelo e-mail Google. Só cuida das questões. O acesso vale assim que a pessoa entra e cai na hora se ela for removida.

Cada questão guarda quem salvou aquela versão (`autor`, na listagem do admin).

## Importação

Até 500 questões e 1 MB por arquivo, em UTF-8. Se uma questão tiver problema, nada é importado.
Cada texto tem um máximo de caracteres: 5000 no enunciado e na explicação e 1000 em cada alternativa (`LIMITES_DE_TEXTO`, em
`questoes/domain/questao.ts`). Em CSV, um campo preenchido além das colunas do cabeçalho também é problema: costuma ser texto
com o separador e sem aspas.
O tópico precisa ser um dos nomes de `questoes/domain/topicos.ts`. Em CSV separado por vírgula, ponha entre aspas os que têm vírgula.
Também é problema repetir o enunciado de uma questão ativa ou de outra do arquivo, sem diferenciar maiúsculas, inclusive
as acentuadas. A comparação usa a coluna `chave`, e o comando que grava também a confere: importações simultâneas não duplicam
questões. O cadastro e a edição pelo formulário aceitam enunciados repetidos.

CSV, com separador `,` ou `;`:

    topico;enunciado;alternativa_a;alternativa_b;alternativa_c;alternativa_d;corretas;explicacao
    Tecnologia e serviços em nuvem;Qual serviço guarda objetos?;Amazon S3;Amazon EBS;Amazon RDS;AWS Lambda;a;O S3 guarda objetos.

Para mais de uma correta, use `a c`. São aceitas alternativas até `alternativa_f`.

JSON, uma lista de questões no mesmo formato de `POST /api/admin/questoes`, com 2 a 6 alternativas (`explicacao` é opcional):

    [
      {
        "topico": "Tecnologia e serviços em nuvem",
        "enunciado": "Qual serviço guarda objetos?",
        "alternativas": [
          { "texto": "Amazon S3", "correta": true },
          { "texto": "Amazon EBS", "correta": false }
        ],
        "explicacao": "O S3 guarda objetos."
      }
    ]

### Trocar todas as questões

O banco de questões usado no site é privado e não está neste repositório: publicá-lo revelaria o gabarito. Para desenvolver, bastam
as de `npm run db:exemplo`. O Git ignora os CSVs de `seeds/`. Para pôr no ar as de um CSV e desativar as outras:

    node scripts/trocar-questoes.mjs seeds/QUESTOES.csv troca.sql
    npx wrangler d1 execute DB --local --file troca.sql     # --remote em produção

As antigas só saem se todas as novas entrarem, e ficam no banco para corrigir as provas em andamento. O acerto por tópico, as favoritas
e a lista de erros dos alunos recomeçam, porque só contam questões ativas. Notas, ranking e ofensiva não mudam.

Ao escrever questões novas:

- Siga o formato da prova: 4 alternativas e 1 certa, ou 5 e 2 certas, com "(escolha duas)" no fim do enunciado.
- Dê ao cenário um requisito que decida a resposta, como custo, esforço ou responsabilidade.
- Use alternativas erradas da mesma categoria e com o mesmo tamanho da certa, que tentem quem sabe pela metade.
- Explique por que a certa atende e por que cada errada não atende, sem citar letras: elas são embaralhadas.
- Confira o gabarito na documentação da AWS e não copie provas, simulados ou cursos.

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

Nas próximas versões, bastam `npm run db:migrar:producao` e `npm run deploy`, nesta ordem: o código novo pode depender
de tabelas e colunas que ainda não existem em produção.
