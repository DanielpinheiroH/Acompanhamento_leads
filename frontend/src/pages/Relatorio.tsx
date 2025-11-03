import React, { useEffect, useMemo, useState } from "react"
import { listLeads } from "../api"
import type { Lead, Etapa } from "../types"

type Buckets = {
  porEtapa: Record<Etapa, Lead[]>
  all: Lead[]
}

const ETAPAS: Etapa[] = ["Recebido","Encaminhado","Atendido","Vendido","Perdido"]

function toDate(d?: string | null) {
  if (!d) return null
  // tenta ISO direto; se vier 'YYYY-MM-DD HH:MM' ainda funciona
  const t = Date.parse(d)
  return isNaN(t) ? null : new Date(t)
}

export default function Relatorio() {
  const [loading, setLoading] = useState(false)
  const [dataIni, setDataIni] = useState<string>("") // YYYY-MM-DD
  const [dataFim, setDataFim] = useState<string>("") // YYYY-MM-DD
  const [buckets, setBuckets] = useState<Buckets>({ porEtapa: {Recebido:[],Encaminhado:[],Atendido:[],Vendido:[],Perdido:[]}, all: [] })

  // carrega por etapa (mais robusto que contar com “todos” no backend)
  async function load() {
    setLoading(true)
    try {
      const porEtapa: Record<Etapa, Lead[]> = {Recebido:[],Encaminhado:[],Atendido:[],Vendido:[],Perdido:[]}
      await Promise.all(ETAPAS.map(async e => {
        const rows = await listLeads({ etapa: e, sort: "atualizado_em", order: "desc" })
        porEtapa[e] = rows
      }))
      const all = ETAPAS.flatMap(e => porEtapa[e])
      setBuckets({ porEtapa, all })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  // filtro por período (client-side usando criado_em)
  const filtered = useMemo(() => {
    if (!dataIni && !dataFim) return buckets
    const start = dataIni ? new Date(`${dataIni}T00:00:00`) : null
    const end   = dataFim ? new Date(`${dataFim}T23:59:59`) : null

    const pass = (l: Lead) => {
      const d = toDate(l.criado_em) || toDate(l.atualizado_em)
      if (!d) return true // se não tiver data, não exclui
      if (start && d < start) return false
      if (end && d > end) return false
      return true
    }

    const porEtapa: Record<Etapa, Lead[]> = {Recebido:[],Encaminhado:[],Atendido:[],Vendido:[],Perdido:[]}
    ETAPAS.forEach(e => { porEtapa[e] = buckets.porEtapa[e].filter(pass) })
    const all = ETAPAS.flatMap(e => porEtapa[e])
    return { porEtapa, all }
  }, [buckets, dataIni, dataFim])

  const count = (e: Etapa) => filtered.porEtapa[e].length
  const total = filtered.all.length

  // “funil” simples
  const funil = [
    { label: "Recebidos",  v: count("Recebido") },
    { label: "Encaminhados", v: count("Encaminhado") },
    { label: "Atendidos",  v: count("Atendido") },
    { label: "Vendidos",   v: count("Vendido") },
    { label: "Perdidos",   v: count("Perdido") },
  ]
  const convRecebidoParaVendido = funil[3].v && funil[0].v ? (funil[3].v / funil[0].v) : 0
  const convAtendidoParaVendido  = funil[3].v && funil[2].v ? (funil[3].v / funil[2].v) : 0

  // rankings
  function top<K extends string>(
    key: K,
    take = 5,
    transform?: (s: string) => string
  ) {
    const map = new Map<string, number>()
    for (const l of filtered.all) {
      const raw = (l as any)[key] as string | null | undefined
      if (!raw) continue
      const base = transform ? transform(raw) : raw
      const parts = key === "tags" ? base.split(",").map(s => s.trim()).filter(Boolean) : [base]
      for (const p of parts) {
        map.set(p, (map.get(p) || 0) + 1)
      }
    }
    const arr = Array.from(map.entries()).sort((a,b)=>b[1]-a[1]).slice(0, take)
    return arr
  }

  const topOrigens     = top("origem", 5, s => s.trim())
  const topEmpresas    = top("empresa", 5, s => s.trim())
  const topExecutivos  = top("executivo", 5, s => s.trim().toUpperCase())
  const topTags        = top("tags", 8, s => s.toLowerCase())

  return (
    <section>
      <h2 style={{margin:'8px 0 14px 0', fontSize:16, color:'var(--muted)'}}>Relatório & Consolidado</h2>

      <div className="panel" style={{display:'grid', gap:12}}>
        <div style={{display:'flex', gap:12, flexWrap:'wrap', alignItems:'end'}}>
          <label>De<br/><input className="input" type="date" value={dataIni} onChange={e=>setDataIni(e.target.value)} /></label>
          <label>Até<br/><input className="input" type="date" value={dataFim} onChange={e=>setDataFim(e.target.value)} /></label>
          <button className="btn" onClick={load} disabled={loading}>{loading ? 'Atualizando…' : 'Recarregar'}</button>
        </div>

        {/* Cards resumo */}
        <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))'}}>
          <StatCard label="Total" value={total} />
          <StatCard label="Recebidos" value={count("Recebido")} />
          <StatCard label="Encaminhados" value={count("Encaminhado")} />
          <StatCard label="Atendidos" value={count("Atendido")} />
          <StatCard label="Vendidos" value={count("Vendido")} />
          <StatCard label="Perdidos" value={count("Perdido")} />
        </div>

        {/* Funil */}
        <div className="panel" style={{padding:12}}>
          <h3 style={{margin:'0 0 10px'}}>Funil</h3>
          <div style={{display:'grid', gap:8}}>
            {funil.map((f) => (
              <Bar key={f.label} label={f.label} value={f.v} max={Math.max(1, ...funil.map(x => x.v))} />
            ))}
          </div>
          <div style={{display:'flex', gap:12, marginTop:10, color:'var(--muted)'}}>
            <span>Conv. Recebido → Vendido: <b>{(convRecebidoParaVendido*100).toFixed(1)}%</b></span>
            <span>Conv. Atendido → Vendido: <b>{(convAtendidoParaVendido*100).toFixed(1)}%</b></span>
          </div>
        </div>

        {/* Rankings */}
        <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))'}}>
          <Rank title="Top Origens" items={topOrigens} />
          <Rank title="Top Empresas" items={topEmpresas} />
          <Rank title="Top Executivos" items={topExecutivos} />
          <Rank title="Tags mais usadas" items={topTags} />
        </div>

        {/* Tabela simples (últimos atualizados) */}
        <div className="panel" style={{overflowX:'auto'}}>
          <h3 style={{margin:'0 0 10px'}}>Últimos leads atualizados</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Nome — Empresa</th>
                <th>Etapa</th>
                <th>Origem</th>
                <th>Executivo</th>
                <th>Criação</th>
                <th>Atualização</th>
              </tr>
            </thead>
            <tbody>
              {filtered.all
                .slice() // copia
                .sort((a,b) => (toDate(b.atualizado_em)?.getTime() ?? 0) - (toDate(a.atualizado_em)?.getTime() ?? 0))
                .slice(0, 30)
                .map(l => (
                <tr key={l.id}>
                  <td>{l.empresa ? `${l.nome} — ${l.empresa}` : l.nome}</td>
                  <td>{l.etapa}</td>
                  <td>{l.origem || '-'}</td>
                  <td>{l.executivo || '-'}</td>
                  <td>{l.criado_em ? new Date(l.criado_em).toLocaleString() : '-'}</td>
                  <td>{l.atualizado_em ? new Date(l.atualizado_em).toLocaleString() : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

/* ====== UI helpers ====== */
function StatCard({ label, value }: {label: string; value: number}) {
  return (
    <div className="card" style={{padding:'12px 14px'}}>
      <div style={{fontSize:12, color:'var(--muted)'}}>{label}</div>
      <div style={{fontSize:22, fontWeight:700}}>{value}</div>
    </div>
  )
}

function Bar({ label, value, max }: {label: string; value: number; max: number}) {
  const w = max ? Math.max(4, Math.round((value / max) * 100)) : 0
  return (
    <div>
      <div style={{display:'flex', justifyContent:'space-between', fontSize:12, color:'var(--muted)'}}>
        <span>{label}</span><span>{value}</span>
      </div>
      <div style={{height:8, background:'var(--surface-2)', border:'1px solid var(--border)', borderRadius:999, overflow:'hidden'}}>
        <div style={{width:`${w}%`, height:'100%', background:'var(--primary)'}} />
      </div>
    </div>
  )
}

function Rank({ title, items }: {title: string; items: [string, number][]}) {
  return (
    <div className="card">
      <div style={{marginBottom:8, color:'var(--muted)', fontSize:14}}>{title}</div>
      <ul style={{margin:0, padding:0, listStyle:'none', display:'grid', gap:6}}>
        {items.length === 0 && <li style={{color:'var(--muted)'}}>—</li>}
        {items.map(([k,v]) => (
          <li key={k} style={{display:'flex', justifyContent:'space-between', gap:8}}>
            <span style={{whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}} title={k}>{k}</span>
            <b>{v}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
