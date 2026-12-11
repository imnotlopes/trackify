-- Bloco 1: jornada do cliente, eventos de página, mapa de calor e teste A/B.

-- Jornada: cada clique de anúncio/UTM que trouxe o visitante (a tabela visitas só guarda o último).
CREATE TABLE IF NOT EXISTS toques (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vid TEXT NOT NULL,
  quando INTEGER NOT NULL,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  src TEXT, fbclid TEXT,
  pagina TEXT, referrer TEXT
);
CREATE INDEX IF NOT EXISTS idx_toques_vid ON toques(vid, quando);
CREATE INDEX IF NOT EXISTS idx_toques_quando ON toques(quando);

-- Cada página vista: rolagem, tempo e cliques (mapa de calor) e a variante do teste A/B.
CREATE TABLE IF NOT EXISTS vistas (
  id TEXT PRIMARY KEY,            -- id da visualização (gerado no navegador)
  vid TEXT NOT NULL,
  quando INTEGER NOT NULL,
  pagina TEXT,                    -- endereço sem parâmetros (origem + caminho)
  movel INTEGER,                  -- 1 = tela de celular
  largura INTEGER,                -- largura da tela em px
  altura_doc INTEGER,             -- altura da página em px
  rolagem INTEGER,                -- até onde rolou, em % da página (0 a 100)
  tempo INTEGER,                  -- segundos com a página visível
  cliques TEXT,                   -- JSON [[x em % da largura, y em px do topo, rótulo], ...]
  ab TEXT                         -- teste:variante
);
CREATE INDEX IF NOT EXISTS idx_vistas_pagina ON vistas(pagina, quando);
CREATE INDEX IF NOT EXISTS idx_vistas_vid ON vistas(vid);
CREATE INDEX IF NOT EXISTS idx_vistas_ab ON vistas(ab);

-- Eventos de página: clique para o checkout (IC) e formulário enviado (Lead).
-- O id é o mesmo event_id mandado ao Pixel, para a API de Conversões deduplicar depois.
CREATE TABLE IF NOT EXISTS eventos (
  id TEXT PRIMARY KEY,
  vid TEXT,
  quando INTEGER NOT NULL,
  nome TEXT NOT NULL,             -- InitiateCheckout, Lead
  pagina TEXT,
  destino TEXT,                   -- link do checkout
  fbp TEXT, fbc TEXT, ip TEXT, user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_eventos_quando ON eventos(quando);
CREATE INDEX IF NOT EXISTS idx_eventos_vid ON eventos(vid);

-- Correspondência avançada: e-mail e telefone que o visitante digitou num formulário.
ALTER TABLE visitas ADD COLUMN email TEXT;
ALTER TABLE visitas ADD COLUMN telefone TEXT;

-- Testes A/B de página.
CREATE TABLE IF NOT EXISTS testes_ab (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  variantes TEXT NOT NULL,        -- JSON [{"v":"A","url":"https://..."}, ...]
  automatico INTEGER NOT NULL DEFAULT 1,  -- 1 = manda mais visitas para quem fatura mais por visitante
  ativo INTEGER NOT NULL DEFAULT 1,
  criado INTEGER NOT NULL
);
