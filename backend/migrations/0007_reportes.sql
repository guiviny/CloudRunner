-- Problemas que os alunos apontam nas questões: um por aluno em cada versão da questão.
-- Está aberto enquanto "resolvido_em" for NULL e a questão estiver ativa. Por isso, editar ou desativar
-- a questão já encerra os reportes dela, sem precisar mexer aqui.
CREATE TABLE reportes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  questao_id INTEGER NOT NULL REFERENCES questoes (id) ON DELETE CASCADE,
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  motivo TEXT NOT NULL,
  comentario TEXT NOT NULL DEFAULT '',
  criado_em INTEGER NOT NULL,
  resolvido_em INTEGER,
  UNIQUE (questao_id, usuario_id)
);
CREATE INDEX reportes_usuario ON reportes (usuario_id);
CREATE INDEX reportes_abertos ON reportes (questao_id) WHERE resolvido_em IS NULL;
