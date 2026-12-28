-- Entregas das provas de visitante, que não ficam em "provas": sem este registro, reenviar trocando uma letra por vez
-- revelaria o gabarito. São só hashes: não dá para chegar à prova nem às respostas de ninguém.
-- WITHOUT ROWID e sem índice em expira_em: cada índice seria mais uma gravação por entrega, e só a limpeza diária,
-- que pode ler a tabela inteira, procura por data.
CREATE TABLE entregas_de_visitante (
  prova_hash TEXT PRIMARY KEY,   -- SHA-256 do id assinado
  respostas_hash TEXT NOT NULL,  -- SHA-256 das respostas normalizadas
  pontos INTEGER NOT NULL,       -- a dificuldade muda com o tempo, e o reenvio devolve a mesma nota
  expira_em INTEGER NOT NULL     -- prazo da prova
) WITHOUT ROWID;
