import React from 'react'
import type { Lead, Etapa } from '../types'

type Props = {
  lead: Lead
  onEdit?: (lead: Lead) => void
  onRegister?: (lead: Lead) => void
  onLose?: (lead: Lead) => void
}

const badgeByEtapa: Record<Etapa, string> = {
  Recebido: 'badge badge-blue',
  Encaminhado: 'badge badge-amber',
  Atendido: 'badge badge-green',
  Vendido: 'badge badge-violet',
  Perdido: 'badge badge-gray',
}

function formatLeadTitle(l: Lead) {
  const nome = l.nome?.trim() || 'Sem nome'
  const empresa = l.empresa?.trim()
  // Nome — Empresa (se houver)
  return empresa ? `${nome} — ${empresa}` : nome
}

export default function LeadCard({ lead, onEdit, onRegister, onLose }: Props) {
  return (
    <div className="card">
      <div className="card-h">
        <div className="title">{formatLeadTitle(lead)}</div>
        <span className={badgeByEtapa[lead.etapa]}>{lead.etapa}</span>
      </div>

      <div className="meta">
        {lead.email && <span className="chip">{lead.email}</span>}
        {lead.telefone && <span className="chip">{lead.telefone}</span>}
        {lead.origem && <span className="chip hollow">{lead.origem}</span>}
        {lead.tags && <span className="chip hollow">{lead.tags}</span>}
      </div>

      {lead.cargo && <div className="subtle">Cargo: {lead.cargo}</div>}
      {lead.produto_desejado && <div className="subtle">Produto: {lead.produto_desejado}</div>}

      <div className="actions">
        <div className="left">
          {onRegister && (
            <button className="btn" onClick={() => onRegister(lead)}>Registrar</button>
          )}
          {onLose && (
            <button className="btn danger" onClick={() => onLose(lead)}>Perder</button>
          )}
        </div>
        <div className="right">
          {onEdit && (
            <button className="btn ghost" onClick={() => onEdit(lead)}>Editar</button>
          )}
        </div>
      </div>
    </div>
  )
}
