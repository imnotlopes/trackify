-- Telas de Meta, taxas, despesas, pixels (API de Conversões), eventos enviados, regras e notificações.

-- Configurações soltas (JSON): meta_token, meta_contas, taxas, custos, notificacoes.
CREATE TABLE IF NOT EXISTS config (
  chave TEXT PRIMARY KEY,
  valor TEXT
);

-- Despesas personalizadas (entram no lucro)
CREATE TABLE IF NOT EXISTS despesas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,             -- AAAA-MM-DD
  tipo TEXT,                      -- unica, mensal
  categoria TEXT,
  descricao TEXT,
  valor REAL NOT NULL,
  criado INTEGER
);
CREATE INDEX IF NOT EXISTS idx_despesas_data ON despesas(data);

-- Pixels da Meta com token da API de Conversões e regras de evento
CREATE TABLE IF NOT EXISTS pixels (
  id TEXT PRIMARY KEY,
  nome TEXT,
  ids TEXT,                       -- JSON [{"id":"123","token":"EAA..."}]
  regras TEXT,                    -- JSON {lead, atc, ic, ic_regra, ic_valores, ic_auto, purchase, purchase_valor, produto, ip}
  ativo INTEGER DEFAULT 1,
  criado INTEGER
);

-- Cada evento mandado para a Meta pelo servidor (tela Eventos)
CREATE TABLE IF NOT EXISTS envios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quando INTEGER NOT NULL,
  status TEXT,                    -- ok, erro
  plataforma TEXT,                -- meta
  evento TEXT,                    -- Purchase, InitiateCheckout, Lead, AddToCart
  pixel TEXT,
  event_id TEXT,
  pedido_id TEXT,
  pagina TEXT,
  resposta TEXT
);
CREATE INDEX IF NOT EXISTS idx_envios_quando ON envios(quando);

-- Regras automáticas (pausar, ativar, mudar orçamento)
CREATE TABLE IF NOT EXISTS regras (
  id TEXT PRIMARY KEY,
  nome TEXT,
  ativo INTEGER DEFAULT 1,
  dados TEXT,                     -- JSON com alvo, ação, condições, período e frequência
  ultima INTEGER,
  criado INTEGER
);
CREATE TABLE IF NOT EXISTS regras_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  regra_id TEXT,
  quando INTEGER,
  objeto_id TEXT,
  objeto_nome TEXT,
  acao TEXT,
  detalhe TEXT,
  ok INTEGER
);
CREATE INDEX IF NOT EXISTS idx_regras_log ON regras_log(regra_id, quando);

-- Cache das respostas da API da Meta (evita bater no limite)
CREATE TABLE IF NOT EXISTS meta_cache (
  chave TEXT PRIMARY KEY,
  quando INTEGER,
  dados TEXT
);
