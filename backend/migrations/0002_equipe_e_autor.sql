-- Admins adicionados pelo painel. Os donos ficam em ADMIN_EMAILS, fora do banco.
-- O e-mail pode ser cadastrado antes do primeiro login da pessoa.
CREATE TABLE administradores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  adicionado_em INTEGER NOT NULL
);
CREATE INDEX usuarios_email ON usuarios (email);

-- Quem cadastrou esta versão da questão; NULL nas antigas ou se a conta foi excluída
ALTER TABLE questoes ADD COLUMN autor_id TEXT REFERENCES usuarios (id) ON DELETE SET NULL;
