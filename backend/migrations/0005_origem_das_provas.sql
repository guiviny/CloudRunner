-- Quem iniciou a prova, para limitar quantas cada um inicia: código da conta ou, sem login, da rede.
-- É cifrado com um segredo da API: por ele, não dá para chegar ao endereço da pessoa.
ALTER TABLE provas ADD COLUMN origem TEXT;
CREATE INDEX provas_origem ON provas (origem, iniciada_em) WHERE origem IS NOT NULL;
