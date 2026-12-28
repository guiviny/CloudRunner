-- "acertou" continua sendo a primeira resposta, usada na dificuldade. Esta é a mais recente, usada para
-- treinar os erros. NULL = o aluno só respondeu uma vez, ou antes desta coluna: vale "acertou".
ALTER TABLE primeiras_respostas ADD COLUMN ultima_acertou INTEGER;

CREATE TABLE favoritas (
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  questao_id INTEGER NOT NULL REFERENCES questoes (id) ON DELETE CASCADE,
  criada_em INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, questao_id)
) WITHOUT ROWID;
CREATE INDEX favoritas_questao ON favoritas (questao_id);
