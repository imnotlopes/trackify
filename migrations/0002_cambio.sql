-- Valores convertidos para real (ofertas em euro/dólar) e cache do câmbio do dia
ALTER TABLE pedidos ADD COLUMN valor_brl REAL;
ALTER TABLE pedidos ADD COLUMN liquido_brl REAL;
CREATE TABLE IF NOT EXISTS cambio (
  moeda TEXT NOT NULL, dia TEXT NOT NULL, taxa REAL NOT NULL,
  PRIMARY KEY (moeda, dia)
);
