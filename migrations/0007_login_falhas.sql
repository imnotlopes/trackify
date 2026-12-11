-- Tentativas de senha erradas, para travar adivinhação (por IP e no total).
CREATE TABLE IF NOT EXISTS login_falhas (
  chave TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  desde INTEGER NOT NULL
);
