import React, { useEffect, useMemo, useState } from "react"
import { listLeads } from "../api"
import type { Lead, Etapa } from "../types"

/* ================================
   Helpers e tipos
================================ */
type Buckets = {
  porEtapa: Record<Etapa, Lead[]>
  all: Lead[]
}

const ETAPAS: Etapa[] = ["Recebido","Encaminhado","Atendido","Vendido","Perdido"]

function toDate(d?: string | null) {
  if (!d) return null
  const t = Date.parse(d)
  return isNaN(t) ? null : new Date(t)
}

function fmtPct(n: number) {
  return `${(n*100).toFixed(1)}%`
}

function leadTitle(l: Lead) {
  return l.empresa ? `${l.nome} — ${l.empresa}` : l.nome
}

/* ================================
   Página
================================ */
export default function Relatorio() {
  const [loading, setLoading] = useState(false)
  const [dataIni, setDataIni] = useState<string>("") // YYYY-MM-DD
  const [dataFim, setDataFim] = useState<string>("") // YYYY-MM-DD
  const [buckets, setBuckets] = useState<Buckets>({ porEtapa: {Recebido:[],Encaminhado:[],Atendido:[],Vendido:[],Perdido:[]}, all: [] })

  // carrega por etapa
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
    { key: "Recebido", label: "Recebidos",  v: count("Recebido") },
    { key: "Encaminhado", label: "Encaminhados", v: count("Encaminhado") },
    { key: "Atendido", label: "Atendidos",  v: count("Atendido") },
    { key: "Vendido", label: "Vendidos",   v: count("Vendido") },
    { key: "Perdido", label: "Perdidos",   v: count("Perdido") },
  ] as const
  const maxFunil = Math.max(1, ...funil.map(f => f.v))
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
    return Array.from(map.entries()).sort((a,b)=>b[1]-a[1]).slice(0, take)
  }

  const topOrigens     = top("origem", 5, s => s.trim())
  const topEmpresas    = top("empresa", 6, s => s.trim())
  const topExecutivos  = top("executivo", 6, s => s.trim().toUpperCase())
  const topTags        = top("tags", 8, s => s.toLowerCase())

  return (
    <section>
      {/* Cabeçalho */}
      <div className="panel" style={{display:'flex', flexWrap:'wrap', justifyContent:'space-between', alignItems:'end', gap:12, marginBottom:12}}>
        <div>
          <h2 style={{margin:'0 0 6px', fontSize:18}}>Relatórios & Consolidado</h2>
          <div style={{fontSize:12, color:'var(--muted)'}}>Visão geral do funil, conversões e rankings</div>
        </div>
        <div style={{display:'flex', gap:12, alignItems:'end'}}>
          <label>De<br/><input className="input" type="date" value={dataIni} onChange={e=>setDataIni(e.target.value)} /></label>
          <label>Até<br/><input className="input" type="date" value={dataFim} onChange={e=>setDataFim(e.target.value)} /></label>
          <div style={{display:'flex', gap:8}}>
            <button className="btn" onClick={load} disabled={loading}>{loading ? 'Atualizando…' : 'Recarregar'}</button>
            {(dataIni || dataFim) && (
              <button className="btn ghost" onClick={()=>{ setDataIni(''); setDataFim('') }}>Limpar filtro</button>
            )}
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', marginBottom:12}}>
        <KPI title="Total" value={total} hint="Leads no período" />
        <KPI title="Recebidos" value={count("Recebido")} />
        <KPI title="Encaminhados" value={count("Encaminhado")} />
        <KPI title="Atendidos" value={count("Atendido")} />
        <KPI title="Vendidos" value={count("Vendido")} badge={fmtPct(convRecebidoParaVendido) + " do total"} />
        <KPI title="Perdidos" value={count("Perdido")} />
      </div>

      {/* Conversões */}
      <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))', marginBottom:12}}>
        <Card title="Conversões do Funil">
          <div style={{display:'grid', gap:10}}>
            {funil.map(f => (
              <Bar key={f.key} label={f.label} value={f.v} max={maxFunil} />
            ))}
          </div>
        </Card>

        <Card title="Taxas de Conversão">
          <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))'}}>
            <MiniKPI title="Recebido → Vendido" value={fmtPct(convRecebidoParaVendido)} />
            <MiniKPI title="Atendido → Vendido" value={fmtPct(convAtendidoParaVendido)} />
          </div>
          <div style={{marginTop:10, fontSize:12, color:'var(--muted)'}}>
            * Baseia-se nas contagens atuais por etapa.
          </div>
        </Card>
      </div>

      {/* Rankings */}
      <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))', marginBottom:12}}>
        <Rank title="Top Origens" items={topOrigens} />
        <Rank title="Top Empresas" items={topEmpresas} />
        <Rank title="Top Executivos" items={topExecutivos} />
        <Rank title="Tags mais usadas" items={topTags} />
      </div>

      {/* Últimos atualizados */}
      <Card title="Últimos leads atualizados">
        <div style={{overflowX:'auto'}}>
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
                .slice()
                .sort((a,b) => (toDate(b.atualizado_em)?.getTime() ?? 0) - (toDate(a.atualizado_em)?.getTime() ?? 0))
                .slice(0, 30)
                .map(l => (
                <tr key={l.id}>
                  <td title={leadTitle(l)}>{leadTitle(l)}</td>
                  <td><StageBadge etapa={l.etapa} /></td>
                  <td>{l.origem || '-'}</td>
                  <td>{l.executivo || '-'}</td>
                  <td>{l.criado_em ? new Date(l.criado_em).toLocaleString() : '-'}</td>
                  <td>{l.atualizado_em ? new Date(l.atualizado_em).toLocaleString() : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  )
}

/* ================================
   Componentes de UI
================================ */
function Card({ title, children }: {title: string; children: React.ReactNode}) {
  return (
    <div className="card" style={{padding:'14px'}}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8}}>
        <h3 style={{margin:0, fontSize:14, color:'var(--muted)'}}>{title}</h3>
      </div>
      {children}
    </div>
  )
}

function KPI({ title, value, hint, badge }: {title:string; value:number|string; hint?:string; badge?:string}) {
  return (
    <div className="card" style={{padding:'16px 18px'}}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
        <div style={{fontSize:12, color:'var(--muted)'}}>{title}</div>
        {badge && <span className="pill" style={{fontSize:11}}>{badge}</span>}
      </div>
      <div style={{fontSize:28, fontWeight:800, lineHeight:1.2, marginTop:4}}>{value}</div>
      {hint && <div style={{fontSize:12, color:'var(--muted)', marginTop:4}}>{hint}</div>}
    </div>
  )
}

function MiniKPI({ title, value }: {title:string; value:string}) {
  return (
    <div className="panel" style={{padding:'12px 14px', display:'grid', gap:6}}>
      <div style={{fontSize:12, color:'var(--muted)'}}>{title}</div>
      <div style={{fontSize:20, fontWeight:700}}>{value}</div>
    </div>
  )
}

function Bar({ label, value, max }: {label: string; value: number; max: number}) {
  const pct = max ? Math.max(4, Math.round((value / max) * 100)) : 0
  return (
    <div>
      <div style={{display:'flex', justifyContent:'space-between', fontSize:12, color:'var(--muted)'}}>
        <span>{label}</span><span><b>{value}</b></span>
      </div>
      <div style={{
        height:10,
        background:'var(--surface-2)',
        border:'1px solid var(--border)',
        borderRadius:999,
        overflow:'hidden',
        boxShadow:'inset 0 1px 0 rgba(0,0,0,.2)'
      }}>
        <div style={{
          width:`${pct}%`,
          height:'100%',
          background:'linear-gradient(90deg, var(--primary), rgba(255,255,255,.12))'
        }} />
      </div>
    </div>
  )
}

function Rank({ title, items }: {title: string; items: [string, number][]}) {
  return (
    <div className="card" style={{padding:'14px'}}>
      <div style={{marginBottom:8, color:'var(--muted)', fontSize:14}}>{title}</div>
      {items.length === 0 ? (
        <div style={{color:'var(--muted)'}}>—</div>
      ) : (
        <ul style={{margin:0, padding:0, listStyle:'none', display:'grid', gap:8}}>
          {items.map(([k,v]) => (
            <li key={k} style={{display:'flex', justifyContent:'space-between', alignItems:'center', gap:10}}>
              <span className="chip" style={{maxWidth:'70%', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}} title={k}>{k}</span>
              <b>{v}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function StageBadge({ etapa }: {etapa: Etapa}) {
  const map: Record<Etapa, string> = {
    Recebido: 'badge badge-blue',
    Encaminhado: 'badge badge-amber',
    Atendido: 'badge badge-green',
    Vendido: 'badge badge-violet',
    Perdido: 'badge badge-gray',
  }
  return <span className={map[etapa]}>{etapa}</span>
}
