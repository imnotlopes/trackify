-- Aparelhos com o app Android do Trackify (recebem o aviso de venda pelo Firebase)
CREATE TABLE IF NOT EXISTS dispositivos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,
  nome TEXT,
  criado INTEGER NOT NULL,
  visto INTEGER NOT NULL
);
