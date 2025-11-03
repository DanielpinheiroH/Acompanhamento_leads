import React, { useEffect, useState } from 'react'
import type { Etapa, Lead } from '../types'
import { listLeads, forwardLead, attendLead, sellLead, loseLead } from '../api'
import LeadCard from '../components/LeadCard'
import Modal from '../components/Modal'
import EditLeadModal from '../components/EditLeadModal'

const EXECUTIVOS = [
  'CAIO',
  'CAROL',
  'JULIANA',
  'JANAINA',
  'LORENA FERNADES',
  'LEILA',
  'FLAVIA',
  'RAFAEL RODRIGO',
  'RODRIGO',
  'FLAVIO',
] as const

const GESTOR_FIXO = 'RAFAEL AUGUSTO'

function formatLeadTitle(l?: Lead | null) {
  if (!l) return ''
  const nome = l.nome?.trim() || ''
  const empresa = l.empresa?.trim()
  return empresa ? `${nome} — ${empresa}` : nome
}

export default function StageBase({
  etapa,
  registerMode, // 'encaminhar' | 'atender' | 'vender' | 'none'
  title,
}:{
  etapa: Etapa
  registerMode: 'encaminhar' | 'atender' | 'vender' | 'none'
  title: string
}) {
  const [items, setItems] = useState<Lead[]>([])
  const [loading, setLoading] = useState(false)
  const [q, setQ] = useState<string>('')

  // Editar (geral)
  const [openEdit, setOpenEdit] = useState(false)
  const [editing, setEditing] = useState<Lead | null>(null)

  // Registrar / Perder (contextuais)
  const [open, setOpen] = useState<null | { type:'register'|'lose', lead: Lead }>(null)
  const [gestor, setGestor] = useState(GESTOR_FIXO)
  const [executivo, setExecutivo] = useState<string>(EXECUTIVOS[0])
  const [attDesc, setAttDesc] = useState('Contato inicial')
  const [valor, setValor] = useState('3500')
  const [produto, setProduto] = useState('Plano')
  const [status, setStatus] = useState('pago')
  const [motivo, setMotivo] = useState('Sem orçamento')
  const [observacao, setObservacao] = useState('')

  async function load(search?: string) {
    setLoading(true)
    try { setItems(await listLeads({ etapa, q: search ?? q, sort:'atualizado_em', order:'desc' })) }
    finally { setLoading(false) }
  }

  useEffect(() => {
    load()
    const onRefresh = () => load()
    const onSearch = (e: any) => { setQ(e.detail?.q || ''); load(e.detail?.q || '') }
    window.addEventListener('leads:refresh', onRefresh as any)
    window.addEventListener('leads:search', onSearch as any)
    return () => {
      window.removeEventListener('leads:refresh', onRefresh as any)
      window.removeEventListener('leads:search', onSearch as any)
    }
  }, [etapa])

  // abrir modais
  function openEditLead(l: Lead) { setEditing(l); setOpenEdit(true) }
  function registerLead(l: Lead) {
    if (registerMode === 'encaminhar') {
      setGestor(GESTOR_FIXO)
      setExecutivo(l.executivo || EXECUTIVOS[0])
    }
    if (registerMode === 'atender') { setAttDesc('Contato inicial') }
    if (registerMode === 'vender') { setValor('3500'); setProduto('Plano'); setStatus('pago') }
    setOpen({ type:'register', lead:l })
  }
  function lose(l: Lead) { setMotivo('Sem orçamento'); setObservacao(''); setOpen({ type:'lose', lead:l }) }

  // submits registrar
  async function submitRegister() {
    if (!open) return
    if (registerMode === 'encaminhar') {
      await forwardLead(open.lead.id, { gestor: GESTOR_FIXO, executivo })
    } else if (registerMode === 'atender') {
      await attendLead(open.lead.id, { tipo:'WhatsApp', descricao: attDesc || undefined })
    } else if (registerMode === 'vender') {
      const v = Number(String(valor).replace(',', '.')); if (isNaN(v)) return alert('Valor inválido')
      await sellLead(open.lead.id, { valor: v, produto: produto || undefined, status_pagamento: status || undefined })
    }
    setOpen(null); await load()
  }
  async function submitLose() {
    if (!open) return
    await loseLead(open.lead.id, { motivo: motivo || undefined, observacao: observacao || undefined })
    setOpen(null); await load()
  }

  return (
    <section>
      <h2 style={{margin:'8px 0 14px 0', fontSize:16, color:'var(--muted)'}}>{title}</h2>

      {loading ? <p>Carregando…</p> : (
        <div className="kanban" style={{gridTemplateColumns:'1fr'}}>
          <div className="col">
            <h3>{title} <span className="pill">{items.length}</span></h3>
            <div className="list">
              {items.map(l => (
                <div key={l.id}>
                  <LeadCard
                    lead={l}
                    onEdit={openEditLead}
                    onRegister={registerLead}
                    onLose={registerMode === 'vender' ? lose : undefined}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal registrar (contextual) */}
      <Modal
        open={!!open && open.type==='register'}
        title={
          registerMode==='encaminhar' ? `Encaminhar — ${formatLeadTitle(open?.lead)}` :
          registerMode==='atender' ? `Registrar atendimento — ${formatLeadTitle(open?.lead)}` :
          registerMode==='vender' ? `Registrar venda — ${formatLeadTitle(open?.lead)}` : 'Registrar'
        }
        onClose={()=>setOpen(null)}
        onSubmit={submitRegister}
        submitLabel={
          registerMode==='encaminhar' ? 'Encaminhar' :
          registerMode==='atender' ? 'Registrar' :
          registerMode==='vender' ? 'Vender' : 'Salvar'
        }
      >
        {registerMode==='encaminhar' && (
          <>
            <label>Gestor<br/>
              <input className="input" value={GESTOR_FIXO} disabled />
            </label>

            <label>Executivo<br/>
              <select className="input" value={executivo} onChange={e=>setExecutivo(e.target.value)}>
                {EXECUTIVOS.map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            </label>
          </>
        )}

        {registerMode==='atender' && (
          <label>Descrição do atendimento<br/>
            <input
              className="input"
              value={attDesc}
              onChange={e=>setAttDesc(e.target.value)}
              placeholder="Ex.: Mensagem inicial enviada"
            />
          </label>
        )}

        {registerMode==='vender' && (
          <>
            <label>Valor (R$)<br/>
              <input className="input" value={valor} onChange={e=>setValor(e.target.value)} placeholder="3500" />
            </label>
            <label>Produto (opcional)<br/>
              <input className="input" value={produto} onChange={e=>setProduto(e.target.value)} placeholder="Plano" />
            </label>
            <label>Status pagamento<br/>
              <select className="input" value={status} onChange={e=>setStatus(e.target.value)}>
                <option value="pago">pago</option>
                <option value="pendente">pendente</option>
                <option value="cancelado">cancelado</option>
              </select>
            </label>
          </>
        )}
      </Modal>

      {/* Modal perder (só na etapa Atendido) */}
      <Modal
        open={!!open && open.type==='lose'}
        title={`Marcar como perdido — ${formatLeadTitle(open?.lead)}`}
        onClose={()=>setOpen(null)}
        onSubmit={submitLose}
        submitLabel="Confirmar"
      >
        <label>Motivo<br/><input className="input" value={motivo} onChange={e=>setMotivo(e.target.value)} placeholder="Sem orçamento" /></label>
        <label>Observação (opcional)<br/><input className="input" value={observacao} onChange={e=>setObservacao(e.target.value)} placeholder="Detalhes" /></label>
      </Modal>

      {/* Modal editar (geral) */}
      <EditLeadModal
        open={openEdit}
        lead={editing}
        onClose={()=>setOpenEdit(false)}
        onUpdated={()=>load()}
      />
    </section>
  )
}
