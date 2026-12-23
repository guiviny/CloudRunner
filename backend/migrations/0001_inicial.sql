-- Questões são imutáveis: editar cria uma nova e desativa a antiga,
-- assim provas em andamento continuam sendo corrigidas pela versão que o aluno viu.
CREATE TABLE questoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topico TEXT NOT NULL,
  enunciado TEXT NOT NULL,
  alternativas TEXT NOT NULL, -- JSON: [{"id":"a","texto":"..."}]
  corretas TEXT NOT NULL,     -- JSON: ["a","c"]
  explicacao TEXT NOT NULL DEFAULT '',
  ativa INTEGER NOT NULL DEFAULT 1,
  criada_em INTEGER NOT NULL
);
CREATE INDEX questoes_ativas ON questoes (topico) WHERE ativa = 1;

CREATE TABLE usuarios (
  id TEXT PRIMARY KEY,
  google_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  apelido TEXT NOT NULL COLLATE NOCASE UNIQUE,
  criado_em INTEGER NOT NULL
);

CREATE TABLE sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  expira_em INTEGER NOT NULL
);
CREATE INDEX sessoes_usuario ON sessoes (usuario_id);

CREATE TABLE provas (
  id TEXT PRIMARY KEY,
  usuario_id TEXT REFERENCES usuarios (id) ON DELETE CASCADE, -- NULL = sem login
  questoes TEXT NOT NULL, -- JSON com os ids sorteados
  total INTEGER NOT NULL,
  iniciada_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  finalizada_em INTEGER,
  acertos INTEGER,
  pontos INTEGER,
  vale_ranking INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX provas_usuario ON provas (usuario_id, finalizada_em) WHERE usuario_id IS NOT NULL;
CREATE INDEX provas_ranking ON provas (usuario_id, finalizada_em, pontos) WHERE vale_ranking = 1;
