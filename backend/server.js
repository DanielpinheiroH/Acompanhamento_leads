import 'dotenv/config'
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import morgan from 'morgan'
import Database from 'better-sqlite3'

// ============================
// Config
// ============================
const PORT = process.env.PORT || 8000
const DB_PATH = process.env.DB_PATH || './acompanhamento.db'

// ============================
// DB (SQLite) e schema
// ============================
const db = new Database(DB_PATH)
db.pragma('journal_mode = WAL')

db.exec(`
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  telefone TEXT,
  email TEXT,
  empresa TEXT,
  origem TEXT,
  etapa TEXT NOT NULL DEFAULT 'Recebido', -- Recebido|Encaminhado|Atendido|Vendido|Perdido
  gestor TEXT,
  executivo TEXT,
  sla_horas_atendimento INTEGER,
  tags TEXT,
  criado_em TEXT DEFAULT (datetime('now')),
  encaminhado_em TEXT,
  atendido_em TEXT,
  vendido_em TEXT,
  perdido_em TEXT,
  perdido_motivo TEXT,
  perdido_obs TEXT
);

CREATE TABLE IF NOT EXISTS interacoes (
  id INTEGER PRIMARY KEY,
  lead_id INTEGER NOT NULL,
  tipo TEXT NOT NULL, -- Chamada|WhatsApp|Email|Reunião|Outro
  descricao TEXT,
  responsavel TEXT,
  realizado_em TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS vendas (
  id INTEGER PRIMARY KEY,
  lead_id INTEGER UNIQUE NOT NULL,
  valor REAL NOT NULL,
  produto TEXT,
  forma_pagamento TEXT,
  status_pagamento TEXT, -- pago|pendente|cancelado
  responsavel_fechamento TEXT,
  vendido_em TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY,
  lead_id INTEGER NOT NULL,
  tipo TEXT NOT NULL, -- CRIADO|ENCAMINHADO|ATENDIDO|VENDIDO|PERDIDO
  dados TEXT,
  autor TEXT,
  criado_em TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_leads_etapa ON leads(etapa);
CREATE INDEX IF NOT EXISTS idx_leads_executivo ON leads(executivo);
CREATE INDEX IF NOT EXISTS idx_interacoes_lead ON interacoes(lead_id);
CREATE INDEX IF NOT EXISTS idx_eventos_lead ON eventos(lead_id);
`)

// ============================
// App
// ============================
const app = express()
app.use(helmet())
app.use(cors())
app.use(express.json({ limit: '1mb' }))
app.use(morgan('dev'))

// Healthcheck
app.get('/', (_req, res) => {
  res.json({ ok: true, name: 'Acompanhamento de Leads API', version: '0.1.0' })
})

// (Próximo passo: endpoints da esteira)
// /leads (POST), /leads/:id/encaminhar (POST), /leads/:id/atender (POST), /leads/:id/vender (POST), /leads/:id/perder (POST)
// /leads (GET) etc.

app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`)
})
