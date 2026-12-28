-- O ranking pronto, para não somar todas as provas a cada consulta. Só gatilhos escrevem aqui, então vale também
-- para a versão da API que estiver no ar enquanto a nova não é publicada.

-- Melhor prova de cada aluno em cada dia, no horário de Brasília. Só entra quem pontuou.
CREATE TABLE melhores_do_dia (
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  dia TEXT NOT NULL, -- AAAA-MM-DD
  pontos INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, dia)
) WITHOUT ROWID;

-- Soma dos melhores dias. Repete o apelido para que o índice já traga os primeiros em ordem, com os empates resolvidos.
CREATE TABLE ranking (
  usuario_id TEXT PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
  apelido TEXT NOT NULL COLLATE NOCASE,
  pontos INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX ranking_pontos ON ranking (pontos DESC, apelido);

CREATE TRIGGER pontuar_no_ranking AFTER UPDATE OF finalizada_em ON provas
WHEN OLD.finalizada_em IS NULL AND NEW.finalizada_em IS NOT NULL
  AND NEW.vale_ranking = 1 AND NEW.usuario_id IS NOT NULL AND NEW.pontos > 0
BEGIN
  -- Soma só o que passar da melhor do dia. Vem antes, enquanto a tabela ainda tem a melhor anterior.
  INSERT INTO ranking (usuario_id, apelido, pontos)
  SELECT u.id, u.apelido, NEW.pontos - COALESCE(m.pontos, 0)
  FROM usuarios u LEFT JOIN melhores_do_dia m
    ON m.usuario_id = u.id AND m.dia = date(NEW.finalizada_em / 1000, 'unixepoch', '-3 hours')
  WHERE u.id = NEW.usuario_id AND NEW.pontos > COALESCE(m.pontos, 0)
  ON CONFLICT (usuario_id) DO UPDATE SET pontos = pontos + excluded.pontos;

  INSERT INTO melhores_do_dia (usuario_id, dia, pontos)
  VALUES (NEW.usuario_id, date(NEW.finalizada_em / 1000, 'unixepoch', '-3 hours'), NEW.pontos)
  ON CONFLICT (usuario_id, dia) DO UPDATE SET pontos = excluded.pontos WHERE excluded.pontos > pontos;
END;

CREATE TRIGGER renomear_no_ranking AFTER UPDATE OF apelido ON usuarios
BEGIN
  UPDATE ranking SET apelido = NEW.apelido WHERE usuario_id = NEW.id;
END;

-- O passado. Os gatilhos já existem: se uma prova for entregue no meio, estes comandos a recontam em vez de somá-la de novo.
INSERT INTO melhores_do_dia (usuario_id, dia, pontos)
SELECT usuario_id, date(finalizada_em / 1000, 'unixepoch', '-3 hours') AS dia, MAX(pontos)
FROM provas WHERE vale_ranking = 1 AND usuario_id IS NOT NULL AND finalizada_em IS NOT NULL AND pontos > 0
GROUP BY usuario_id, dia
ON CONFLICT (usuario_id, dia) DO UPDATE SET pontos = excluded.pontos;

INSERT INTO ranking (usuario_id, apelido, pontos)
SELECT u.id, u.apelido, SUM(m.pontos) FROM melhores_do_dia m JOIN usuarios u ON u.id = m.usuario_id
WHERE true GROUP BY u.id
ON CONFLICT (usuario_id) DO UPDATE SET pontos = excluded.pontos;
