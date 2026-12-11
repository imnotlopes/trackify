-- Visitantes que passaram pelas páginas (1 linha por visitante; guarda o último clique com UTM)
CREATE TABLE IF NOT EXISTS visitas (
  id TEXT PRIMARY KEY,            -- id do visitante (rp + 14 caracteres)
  criado INTEGER NOT NULL,        -- 1ª visita (epoch ms)
  visto INTEGER NOT NULL,         -- última visita
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  src TEXT, fbclid TEXT, fbc TEXT, fbp TEXT,
  pagina TEXT, referrer TEXT,
  ip TEXT, user_agent TEXT, pais TEXT, cidade TEXT,
  pageviews INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_visitas_criado ON visitas(criado);

-- Webhooks cadastrados (um por checkout/conta)
CREATE TABLE IF NOT EXISTS webhooks (
  id TEXT PRIMARY KEY,            -- token que vai na URL /wh/<id>
  nome TEXT NOT NULL,
  plataforma TEXT NOT NULL,       -- hotmart, stripe, wiapy, lojou, generico
  segredo TEXT,                   -- hottok, whsec_..., token do checkout
  mapa TEXT,                      -- JSON opcional: campo -> caminho no payload
  criado INTEGER NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1
);

-- Pedidos normalizados
CREATE TABLE IF NOT EXISTS pedidos (
  id TEXT PRIMARY KEY,            -- plataforma:id_externo
  webhook_id TEXT, plataforma TEXT, id_externo TEXT,
  status TEXT NOT NULL,           -- aprovado, pendente, recusado, reembolsado, chargeback, abandonado, outro
  produto TEXT, valor REAL, valor_liquido REAL, moeda TEXT, pagamento TEXT,
  email TEXT, nome TEXT, telefone TEXT, pais TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  src TEXT, sck TEXT, vid TEXT,
  criado INTEGER NOT NULL, atualizado INTEGER NOT NULL, aprovado_em INTEGER
);
CREATE INDEX IF NOT EXISTS idx_pedidos_criado ON pedidos(criado);
CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status);

-- Log bruto de tudo que chegou nos webhooks (para conferir e ajustar adaptadores)
CREATE TABLE IF NOT EXISTS webhook_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  webhook_id TEXT, recebido INTEGER NOT NULL,
  resultado TEXT,                 -- ok, ignorado, erro, nao_autorizado
  pedido_id TEXT, erro TEXT, corpo TEXT
);
CREATE INDEX IF NOT EXISTS idx_wlog ON webhook_log(webhook_id, recebido);
