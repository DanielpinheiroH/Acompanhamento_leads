// server.js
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
  atualizado_em TEXT DEFAULT (datetime('now')),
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

// === MIGRAÇÃO DE COLUNAS NOVAS (idempotente) ===
function addLeadColumnIfMissing(colName, ddl) {
  const cols = db.prepare(`PRAGMA table_info(leads)`).all()
  const exists = cols.some(c => c.name === colName)
  if (!exists) db.exec(`ALTER TABLE leads ADD COLUMN ${ddl}`)
}

// Novas colunas funcionais
addLeadColumnIfMissing('cargo',               `cargo TEXT`)
addLeadColumnIfMissing('produto_desejado',    `produto_desejado TEXT`)
addLeadColumnIfMissing('data_desejada',       `data_desejada TEXT`)    // YYYY-MM-DD
addLeadColumnIfMissing('horario_desejado',    `horario_desejado TEXT`) // HH:MM

// ✅ Garantir que 'atualizado_em' exista mesmo em DBs antigos
addLeadColumnIfMissing('atualizado_em',       `atualizado_em TEXT DEFAULT (datetime('now'))`)
db.exec(`UPDATE leads SET atualizado_em = COALESCE(atualizado_em, criado_em, datetime('now')) WHERE atualizado_em IS NULL`)

// ============================
// App & helpers
// ============================
const app = express()
app.use(helmet())
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))
app.use(express.json({ limit: '1mb' }))
app.use(morgan('dev'))

function nowISO() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19)
}
function getLeadOr404(id) {
  const lead = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(id)
  if (!lead) {
    const err = new Error('Lead não encontrado')
    err.status = 404
    throw err
  }
  return lead
}
function addEvento(leadId, tipo, dados = null, autor = null) {
  db.prepare(
    `INSERT INTO eventos (lead_id, tipo, dados, autor, criado_em) VALUES (?, ?, ?, ?, ?)`
  ).run(leadId, tipo, dados ? JSON.stringify(dados) : null, autor, nowISO())
}
function touchLead(id) {
  db.prepare(`UPDATE leads SET atualizado_em = ? WHERE id = ?`).run(nowISO(), id)
}

// ============================
// Healthcheck
// ============================
app.get('/', (_req, res) => {
  res.json({ ok: true, name: 'Acompanhamento de Leads API', version: '0.4.0' })
})

// ============================
// 1) RECEBER LEAD (com cargo/produto/data/horário)
// ============================
app.post('/leads', (req, res, next) => {
  try {
    const {
      nome,
      telefone = null,
      email = null,
      empresa = null,
      origem = null,
      tags = null,
      sla_horas_atendimento = null,
      cargo = null,
      produto_desejado = null,
      data_desejada = null,     // "YYYY-MM-DD"
      horario_desejado = null,  // "HH:MM"
      autor = null
    } = req.body || {}

    if (!nome) return res.status(400).json({ error: 'nome é obrigatório' })

    const sql = `
      INSERT INTO leads (
        nome, telefone, email, empresa, origem, tags, sla_horas_atendimento,
        cargo, produto_desejado, data_desejada, horario_desejado,
        etapa, criado_em, atualizado_em
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Recebido', ?, ?)
    `
    const params = [
      nome, telefone, email, empresa, origem, tags, sla_horas_atendimento,
      cargo, produto_desejado, data_desejada, horario_desejado,
      nowISO(), nowISO()
    ]
    const info = db.prepare(sql).run(...params)

    addEvento(
      info.lastInsertRowid,
      'CRIADO',
      { origem, tags, sla_horas_atendimento, cargo, produto_desejado, data_desejada, horario_desejado },
      autor
    )

    const lead = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(info.lastInsertRowid)
    res.status(201).json(lead)
  } catch (e) { next(e) }
})

// ============================
// 1.1) EDITAR LEAD (PUT /leads/:id)
// ============================
app.put('/leads/:id', (req, res, next) => {
  try {
    const { id } = req.params
    getLeadOr404(id)

    const {
      nome,
      telefone = null,
      email = null,
      empresa = null,
      origem = null,
      tags = null,
      sla_horas_atendimento = null,
      cargo = null,
      produto_desejado = null,
      data_desejada = null,     // "YYYY-MM-DD"
      horario_desejado = null,  // "HH:MM"
      autor = null
    } = req.body || {}

    if (!nome) return res.status(400).json({ error: 'nome é obrigatório' })

    const sql = `
      UPDATE leads SET
        nome = ?, telefone = ?, email = ?, empresa = ?, origem = ?, tags = ?,
        sla_horas_atendimento = ?, cargo = ?, produto_desejado = ?, data_desejada = ?, horario_desejado = ?,
        atualizado_em = ?
      WHERE id = ?
    `
    db.prepare(sql).run(
      nome, telefone, email, empresa, origem, tags,
      sla_horas_atendimento, cargo, produto_desejado, data_desejada, horario_desejado,
      nowISO(), id
    )

    addEvento(id, 'ATUALIZADO', { nome, telefone, email, empresa, origem, tags, sla_horas_atendimento, cargo, produto_desejado, data_desejada, horario_desejado }, autor)

    const lead = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(id)
    res.json(lead)
  } catch (e) { next(e) }
})

// ============================
// 2) ENCAMINHAR (gestor → executivo)
// ============================
app.post('/leads/:id/encaminhar', (req, res, next) => {
  try {
    const { id } = req.params
    const lead = getLeadOr404(id)

    const { gestor, executivo, sla_horas_atendimento = lead.sla_horas_atendimento, autor = gestor } = req.body || {}
    if (!gestor || !executivo) return res.status(400).json({ error: 'gestor e executivo são obrigatórios' })

    db.prepare(`
      UPDATE leads
      SET gestor = ?, executivo = ?, sla_horas_atendimento = ?, etapa = 'Encaminhado', encaminhado_em = ?, atualizado_em = ?
      WHERE id = ?
    `).run(gestor, executivo, sla_horas_atendimento, nowISO(), nowISO(), id)

    addEvento(id, 'ENCAMINHADO', { gestor, executivo, sla_horas_atendimento }, autor)
    const updated = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(id)
    res.json(updated)
  } catch (e) { next(e) }
})

// ============================
// 3) ATENDER (primeiro contato do executivo)
// ============================
app.post('/leads/:id/atender', (req, res, next) => {
  try {
    const { id } = req.params
    const lead = getLeadOr404(id)

    const { tipo = 'Outro', descricao = null, responsavel = lead.executivo || null, realizado_em = nowISO(), autor = responsavel } = req.body || {}

    db.prepare(`
      INSERT INTO interacoes (lead_id, tipo, descricao, responsavel, realizado_em)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, tipo, descricao, responsavel, realizado_em)

    if (lead.etapa !== 'Atendido' && lead.etapa !== 'Vendido' && lead.etapa !== 'Perdido') {
      db.prepare(`
        UPDATE leads SET etapa = 'Atendido', atendido_em = ?, atualizado_em = ? WHERE id = ?
      `).run(nowISO(), nowISO(), id)
      addEvento(id, 'ATENDIDO', { tipo, descricao, responsavel }, autor)
    } else {
      touchLead(id)
    }

    const updated = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(id)
    res.json(updated)
  } catch (e) { next(e) }
})

// ============================
// 4) VENDER
// ============================
app.post('/leads/:id/vender', (req, res, next) => {
  try {
    const { id } = req.params
    getLeadOr404(id)

    const {
      valor,
      produto = null,
      forma_pagamento = null,
      status_pagamento = null, // pago|pendente|cancelado
      responsavel_fechamento = null,
      vendido_em = nowISO(),
      autor = responsavel_fechamento
    } = req.body || {}

    if (valor == null || isNaN(Number(valor))) {
      return res.status(400).json({ error: 'valor é obrigatório e numérico' })
    }

    const vendaExistente = db.prepare(`SELECT 1 FROM vendas WHERE lead_id = ?`).get(id)
    if (vendaExistente) return res.status(409).json({ error: 'lead já possui venda registrada' })

    db.prepare(`
      INSERT INTO vendas (lead_id, valor, produto, forma_pagamento, status_pagamento, responsavel_fechamento, vendido_em)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, Number(valor), produto, forma_pagamento, status_pagamento, responsavel_fechamento, vendido_em)

    db.prepare(`UPDATE leads SET etapa = 'Vendido', vendido_em = ?, atualizado_em = ? WHERE id = ?`).run(vendido_em, nowISO(), id)
    addEvento(id, 'VENDIDO', { valor, produto, forma_pagamento, status_pagamento, responsavel_fechamento }, autor)

    const lead = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(id)
    res.json(lead)
  } catch (e) { next(e) }
})

// ============================
// (Opcional) PERDER
// ============================
app.post('/leads/:id/perder', (req, res, next) => {
  try {
    const { id } = req.params
    getLeadOr404(id)

    const { motivo = null, observacao = null, autor = null } = req.body || {}

    db.prepare(`
      UPDATE leads
      SET etapa = 'Perdido', perdido_em = ?, perdido_motivo = ?, perdido_obs = ?, atualizado_em = ?
      WHERE id = ?
    `).run(nowISO(), motivo, observacao, nowISO(), id)

    addEvento(id, 'PERDIDO', { motivo, observacao }, autor)
    const lead = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(id)
    res.json(lead)
  } catch (e) { next(e) }
})

// ============================
// LISTAGENS E CONSULTAS
// ============================
// GET /leads?etapa=&executivo=&gestor=&origem=&q=&page=1&page_size=20&sort=atualizado_em&order=desc
app.get('/leads', (req, res, next) => {
  try {
    const { etapa, executivo, gestor, origem, q } = req.query

    // paginação
    const page = Math.max(parseInt(req.query.page || '1', 10), 1)
    const pageSize = Math.min(Math.max(parseInt(req.query.page_size || '20', 10), 1), 200)
    const offset = (page - 1) * pageSize

    // ordenação (robusta)
    const sortable = new Set(['criado_em','atualizado_em','encaminhado_em','atendido_em','vendido_em'])
    const sortCandidate = String(req.query.sort || 'atualizado_em')
    const sort = sortable.has(sortCandidate) ? sortCandidate : 'atualizado_em'
    const order = String(req.query.order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC'

    // filtros
    let where = `WHERE 1=1`
    const args = []
    if (etapa) { where += ` AND etapa = ?`; args.push(String(etapa)) }
    if (executivo) { where += ` AND executivo = ?`; args.push(String(executivo)) }
    if (gestor) { where += ` AND gestor = ?`; args.push(String(gestor)) }
    if (origem) { where += ` AND origem = ?`; args.push(String(origem)) }
    if (q) {
      where += ` AND (
        COALESCE(nome,'') LIKE ? OR
        COALESCE(email,'') LIKE ? OR
        COALESCE(empresa,'') LIKE ? OR
        COALESCE(tags,'') LIKE ? OR
        COALESCE(cargo,'') LIKE ? OR
        COALESCE(produto_desejado,'') LIKE ?
      )`
      const like = `%${q}%`
      args.push(like, like, like, like, like, like)
    }

    const total = db.prepare(`SELECT COUNT(*) as c FROM leads ${where}`).get(...args)?.c || 0

    const rows = db.prepare(`
      SELECT * FROM leads
      ${where}
      ORDER BY ${sort} ${order}
      LIMIT ? OFFSET ?
    `).all(...args, pageSize, offset)

    res.json({
      page,
      page_size: pageSize,
      total,
      total_pages: Math.ceil(total / pageSize),
      sort,
      order: order.toLowerCase(),
      data: rows
    })
  } catch (e) { next(e) }
})

app.get('/leads/:id', (req, res, next) => {
  try {
    const { id } = req.params
    const lead = getLeadOr404(id)
    const interacoes = db.prepare(`SELECT * FROM interacoes WHERE lead_id = ? ORDER BY realizado_em DESC`).all(id)
    const venda = db.prepare(`SELECT * FROM vendas WHERE lead_id = ?`).get(id)
    res.json({ ...lead, interacoes, venda: venda || null })
  } catch (e) { next(e) }
})

app.get('/leads/:id/interacoes', (req, res, next) => {
  try {
    const { id } = req.params
    getLeadOr404(id)
    const interacoes = db.prepare(`SELECT * FROM interacoes WHERE lead_id = ? ORDER BY realizado_em DESC`).all(id)
    res.json(interacoes)
  } catch (e) { next(e) }
})

// Timeline (auditoria)
app.get('/leads/:id/timeline', (req, res, next) => {
  try {
    const { id } = req.params
    getLeadOr404(id)
    const eventos = db.prepare(`SELECT * FROM eventos WHERE lead_id = ? ORDER BY criado_em DESC`).all(id)
    res.json(eventos.map(e => ({ ...e, dados: e.dados ? JSON.parse(e.dados) : null })))
  } catch (e) { next(e) }
})

// ============================
// MÉTRICAS
// ============================
app.get('/pipeline/resumo', (_req, res, next) => {
  try {
    const porEtapa = db.prepare(`SELECT etapa, COUNT(*) AS qtd FROM leads GROUP BY etapa`).all()
    const valorVendido = db.prepare(`SELECT SUM(valor) AS valor_total FROM vendas`).get()
    res.json({
      por_etapa: porEtapa.reduce((acc, r) => ({ ...acc, [r.etapa]: r.qtd }), {}),
      valor_total_vendido: Number(valorVendido?.valor_total || 0)
    })
  } catch (e) { next(e) }
})

app.get('/sla/abertos', (_req, res, next) => {
  try {
    const rows = db.prepare(`
      SELECT id, nome, gestor, executivo, sla_horas_atendimento, encaminhado_em, atendido_em
      FROM leads
      WHERE encaminhado_em IS NOT NULL AND atendido_em IS NULL
      ORDER BY encaminhado_em ASC
    `).all()

    const enrich = rows.map(r => {
      const start = r.encaminhado_em ? new Date(r.encaminhado_em) : null
      const end = new Date()
      const horas = start ? (end - start) / 36e5 : 0
      const sla = r.sla_horas_atendimento ?? null
      const status = sla == null ? 'sem_sla' : (horas <= sla ? 'no_prazo' : 'atrasado')
      const horas_restantes = sla == null ? null : (sla - horas)
      return { ...r, horas_decorridas: +horas.toFixed(2), sla_status: status, horas_restantes: horas_restantes != null ? +horas_restantes.toFixed(2) : null }
    })

    res.json(enrich)
  } catch (e) { next(e) }
})

// ============================
// Listas auxiliares
// ============================
app.get('/executivos', (_req, res) => {
  const rows = db.prepare(`SELECT DISTINCT executivo FROM leads WHERE executivo IS NOT NULL AND executivo <> '' ORDER BY executivo`).all()
  res.json(rows.map(r => r.executivo))
})
app.get('/gestores', (_req, res) => {
  const rows = db.prepare(`SELECT DISTINCT gestor FROM leads WHERE gestor IS NOT NULL AND gestor <> '' ORDER BY gestor`).all()
  res.json(rows.map(r => r.gestor))
})
app.get('/origens', (_req, res) => {
  const rows = db.prepare(`SELECT DISTINCT origem FROM leads WHERE origem IS NOT NULL AND origem <> '' ORDER BY origem`).all()
  res.json(rows.map(r => r.origem))
})

// ============================
// Seed (opcional, idempotente)
// ============================
app.post('/dev/seed', (_req, res, next) => {
  try {
    const now = nowISO()
    const leads = [
      { nome: 'Maria Silva', origem: 'Instagram', tags: 'prioridade', etapa: 'Recebido' },
      { nome: 'João Souza', origem: 'Site', etapa: 'Encaminhado', gestor: 'Lorena', executivo: 'Rafael', encaminhado_em: now },
      { nome: 'Ana Costa', origem: 'Indicação', etapa: 'Atendido', gestor: 'Lorena', executivo: 'Rafael', encaminhado_em: now, atendido_em: now },
    ]
    const ins = db.prepare(`
      INSERT INTO leads (nome, origem, tags, etapa, gestor, executivo, encaminhado_em, atendido_em, criado_em, atualizado_em)
      VALUES (@nome, @origem, @tags, @etapa, @gestor, @executivo, @encaminhado_em, @atendido_em, @criado_em, @atualizado_em)
    `)
    const tx = db.transaction(ls => {
      ls.forEach(l => ins.run({ ...l, criado_em: now, atualizado_em: now }))
    })
    tx(leads)

    // uma venda pra exemplo (sem quebrar UNIQUE)
    const leadAtendido = db.prepare(`SELECT id FROM leads WHERE etapa='Atendido' LIMIT 1`).get()
    if (leadAtendido) {
      const id = leadAtendido.id
      const existe = db.prepare(`SELECT 1 FROM vendas WHERE lead_id = ?`).get(id)
      if (!existe) {
        db.prepare(`
          INSERT INTO vendas (lead_id, valor, produto, status_pagamento, responsavel_fechamento)
          VALUES (?, ?, ?, ?, ?)
        `).run(id, 3500, 'Plano Semestral', 'pago', 'Rafael')
      }
      db.prepare(`UPDATE leads SET etapa='Vendido', vendido_em=?, atualizado_em=? WHERE id = ?`).run(now, now, id)
      addEvento(id, 'VENDIDO', { valor: 3500, produto: 'Plano Semestral' }, 'Rafael')
    }

    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ============================
// Diagnóstico rápido
// ============================
app.get('/__diag', (_req, res) => {
  try {
    const cols = db.prepare(`PRAGMA table_info(leads)`).all()
    const cnt = db.prepare(`SELECT COUNT(*) as c FROM leads`).get()?.c || 0
    const sample = db.prepare(`SELECT id, nome, etapa, atualizado_em, cargo, produto_desejado FROM leads ORDER BY id DESC LIMIT 5`).all()
    res.json({ ok: true, cols, count: cnt, sample })
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e && e.message || e) })
  }
})

// ============================
// Error handler (verboso)
// ============================
app.use((err, _req, res, _next) => {
  const status = err.status || 500
  const body = {
    error: err?.message || 'Erro interno',
    status,
    stack: process.env.NODE_ENV === 'production' ? undefined : (err?.stack || null),
  }
  console.error('ERRO:', body)
  res.status(status).json(body)
})

// ============================
// Start
// ============================
app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`)
})
