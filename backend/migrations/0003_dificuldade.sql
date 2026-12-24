-- Primeira resposta de cada aluno logado a cada questão: nas seguintes, ele já viu o gabarito
CREATE TABLE primeiras_respostas (
  questao_id INTEGER NOT NULL REFERENCES questoes (id) ON DELETE CASCADE,
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  acertou INTEGER NOT NULL,
  PRIMARY KEY (questao_id, usuario_id)
) WITHOUT ROWID;
CREATE INDEX primeiras_respostas_usuario ON primeiras_respostas (usuario_id);

-- Totais prontos, para o sorteio não precisar somar as respostas.
-- Se a conta for excluída, os totais ficam: não identificam ninguém.
ALTER TABLE questoes ADD COLUMN responderam INTEGER NOT NULL DEFAULT 0;
ALTER TABLE questoes ADD COLUMN acertaram INTEGER NOT NULL DEFAULT 0;

CREATE TRIGGER contar_primeira_resposta AFTER INSERT ON primeiras_respostas
BEGIN
  UPDATE questoes SET responderam = responderam + 1, acertaram = acertaram + NEW.acertou WHERE id = NEW.questao_id;
END;
