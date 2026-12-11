-- Aparelhos que recebem o aviso de venda pelo Web Push (iPhone com o painel na tela de início, e navegadores do PC)
CREATE TABLE IF NOT EXISTS push_web (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  nome TEXT,
  criado INTEGER NOT NULL,
  visto INTEGER NOT NULL
);
