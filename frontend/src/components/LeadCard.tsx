import React from 'react'
import type { Lead } from '../types'

export default function LeadCard({
  lead, onEdit, onRegister, onLose,
}:{ lead: Lead; onEdit:(l:Lead)=>void; onRegister:(l:Lead)=>void; onLose?:(l:Lead)=>void }) {
  const tags = (lead.tags || '').split(',').map(s=>s.trim()).filter(Boolean)
  return (
    <div className="card">
      <div className="top"><strong>{lead.nome}</strong><span className="muted">{lead.empresa ?? lead.origem ?? ''}</span></div>
      {tags.length>0 && <div className="tags">{tags.map((t,i)=><span key={i} className="tag">{t}</span>)}</div>}
      <div className="actions">
        <button className="btn" onClick={()=>onEdit(lead)}>Editar</button>
        <button className="btn primary" onClick={()=>onRegister(lead)}>Registrar</button>
        {onLose && <button className="btn lose" onClick={()=>onLose(lead)}>Perder</button>}
      </div>
      <div className="footer"><span className="muted">Exec: {lead.executivo || '—'}</span><span className="pill">{lead.etapa}</span></div>
    </div>
  )
}
