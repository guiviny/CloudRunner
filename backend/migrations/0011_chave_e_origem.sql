-- chave: o enunciado sem espaços nas pontas e em minúsculas, como em Questao.chave, para reconhecer questões repetidas.
-- origem: id da primeira versão da questão, para reconhecer as outras. NULL = é a primeira, ou foi editada antes desta coluna.
ALTER TABLE questoes ADD COLUMN chave TEXT;
ALTER TABLE questoes ADD COLUMN origem INTEGER;

-- O lower() do SQLite só converte ASCII: as maiúsculas acentuadas do português são trocadas uma a uma.
-- Os códigos do trim são os espaços que o trim() do JavaScript remove.
UPDATE questoes SET chave =
  replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
    lower(trim(enunciado, char(9, 10, 11, 12, 13, 32, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202, 8232, 8233, 8239, 8287, 12288, 65279))),
    'Á', 'á'), 'À', 'à'), 'Â', 'â'), 'Ã', 'ã'), 'É', 'é'), 'Ê', 'ê'), 'Í', 'í'), 'Ó', 'ó'), 'Ô', 'ô'), 'Õ', 'õ'), 'Ú', 'ú'), 'Ü', 'ü'), 'Ç', 'ç');

-- A versão anterior da API, no ar até o deploy, e os seeds gravam sem a chave: o banco a preenche com a mesma conta
CREATE TRIGGER preencher_chave AFTER INSERT ON questoes WHEN NEW.chave IS NULL
BEGIN
  UPDATE questoes SET chave =
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
      lower(trim(enunciado, char(9, 10, 11, 12, 13, 32, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202, 8232, 8233, 8239, 8287, 12288, 65279))),
      'Á', 'á'), 'À', 'à'), 'Â', 'â'), 'Ã', 'ã'), 'É', 'é'), 'Ê', 'ê'), 'Í', 'í'), 'Ó', 'ó'), 'Ô', 'ô'), 'Õ', 'õ'), 'Ú', 'ú'), 'Ü', 'ü'), 'Ç', 'ç')
  WHERE id = NEW.id;
END;

-- Sem UNIQUE: o cadastro e a edição aceitam enunciados repetidos
CREATE INDEX questoes_chave ON questoes (chave) WHERE ativa = 1;
CREATE INDEX questoes_origem ON questoes (origem) WHERE origem IS NOT NULL;
