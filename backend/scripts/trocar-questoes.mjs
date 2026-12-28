/**
 * Gera o SQL que põe no ar as questões de um CSV e desativa todas as outras.
 *
 *   node scripts/trocar-questoes.mjs seeds/QUESTOES.csv troca.sql
 *   npx wrangler d1 execute DB --local --file troca.sql     (ou --remote, em produção)
 *
 * As antigas só saem se todas as novas tiverem entrado, e rodar o mesmo SQL de novo não muda nada.
 * Elas são desativadas, não apagadas: provas em andamento ainda precisam delas para a correção.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const [origem, destino] = process.argv.slice(2)
if (!origem || !destino) throw new Error('Uso: node scripts/trocar-questoes.mjs QUESTOES.csv SAIDA.sql')

const importar = async caminho => (await runnerImport(`./src/modules/questoes/${caminho}`)).module
const { questoesDoCsv } = await importar('application/csv.ts')
const { FabricaDeQuestoes } = await importar('domain/fabrica.ts')
const { Questao } = await importar('domain/questao.ts')

// A mesma conferência do cadastro, que também sorteia as letras
const questoes = questoesDoCsv(readFileSync(origem, 'utf8')).map(q => FabricaDeQuestoes.criar(q))
if (new Set(questoes.map(q => Questao.chave(q.enunciado))).size !== questoes.length) throw new Error('Há enunciados repetidos no arquivo')

/** Marca as linhas desta troca. */
const agora = Date.now()
/** O D1 aceita no máximo 100 KB por comando. */
const POR_COMANDO = 20
const texto = valor => `'${valor.replaceAll("'", "''")}'`

const comandos = []
for (let i = 0; i < questoes.length; i += POR_COMANDO)
  comandos.push(`INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em)
SELECT value ->> 'topico', value ->> 'enunciado', value -> 'alternativas', value -> 'corretas', value ->> 'explicacao', ${agora}
FROM json_each(${texto(JSON.stringify(questoes.slice(i, i + POR_COMANDO)))}) nova
WHERE NOT EXISTS (SELECT 1 FROM questoes q WHERE q.criada_em = ${agora} AND q.enunciado = nova.value ->> 'enunciado');`)

comandos.push(`UPDATE questoes SET ativa = 0
WHERE ativa = 1 AND criada_em <> ${agora} AND (SELECT COUNT(*) FROM questoes WHERE criada_em = ${agora}) = ${questoes.length};`)

writeFileSync(destino, `${comandos.join('\n\n')}\n`)
console.log(`${questoes.length} questões em ${destino}, com a marca criada_em = ${agora}`)
