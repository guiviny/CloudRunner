-- Quantas questões cada aluno respondeu por dia, no horário de Brasília. Alimenta a ofensiva e o mapa de atividade.
CREATE TABLE atividade_diaria (
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  dia TEXT NOT NULL, -- AAAA-MM-DD
  respostas INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, dia)
) WITHOUT ROWID;

-- O passado vem das provas entregues com login. Elas não guardam quantas questões ficaram em branco, então valem
-- os acertos: é o mínimo que o aluno com certeza respondeu. O treino antigo não tem data e não dá para recuperar.
INSERT INTO atividade_diaria (usuario_id, dia, respostas)
SELECT usuario_id, date(finalizada_em / 1000, 'unixepoch', '-3 hours') AS dia, SUM(acertos)
FROM provas WHERE usuario_id IS NOT NULL AND finalizada_em IS NOT NULL AND acertos > 0
GROUP BY usuario_id, dia;
