-- Um dashboard por produto: quais vendas são dele e qual Meta ele usa. O consolidado soma todos.
CREATE TABLE IF NOT EXISTS dashboards (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  cor TEXT,
  produtos TEXT,                  -- JSON com nomes exatos de produtos escolhidos
  palavras TEXT,                  -- JSON: produto cujo nome contém uma delas entra aqui
  sites TEXT,                     -- JSON com os endereços das páginas (para visitas e checkout)
  meta_token TEXT,                -- token próprio; vazio usa o token geral
  meta_contas TEXT,               -- JSON [{id, nome, moeda}]
  criado INTEGER NOT NULL
);

-- Despesa de um dashboard (vazio = geral, só entra no consolidado)
ALTER TABLE despesas ADD COLUMN dash TEXT;
