import React, { useEffect, useState } from 'react'
import Modal from './Modal'
import { updateLead, API } from '../api'
import type { Lead } from '../types'

export default function EditLeadModal({
  open, lead, onClose, onUpdated,
}:{
  open: boolean
  lead: Lead | null
  onClose: () => void
  onUpdated: () => void
}) {
  const [submitting, setSubmitting] = useState(false)
  const [origens, setOrigens] = useState<string[]>([])

  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [telefone, setTelefone] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [origem, setOrigem] = useState('')
  const [tags, setTags] = useState('')
  const [sla, setSla] = useState<number | ''>(24)
  const [cargo, setCargo] = useState('')
  const [produto, setProduto] = useState('')
  const [dataDesejada, setDataDesejada] = useState('')
  const [horarioDesejado, setHorarioDesejado] = useState('')

  useEffect(() => {
    if (!open || !lead) return
    setNome(lead.nome || '')
    setEmail(lead.email || '')
    setTelefone(lead.telefone || '')
    setEmpresa(lead.empresa || '')
    setOrigem(lead.origem || '')
    setTags(lead.tags || '')
    setSla(lead.sla_horas_atendimento ?? 24)
    setCargo(lead.cargo || '')
    setProduto(lead.produto_desejado || '')
    setDataDesejada(lead.data_desejada || '')
    setHorarioDesejado(lead.horario_desejado || '')

    API.get<string[]>('/origens').then(r => setOrigens(r.data ?? [])).catch(() => {})
  }, [open, lead])

  async function handleSubmit() {
    if (!lead) return
    if (!nome.trim()) return alert('Informe o nome.')

    setSubmitting(true)
    try {
      await updateLead(lead.id, {
        nome: nome.trim(),
        email: email.trim() || undefined,
        telefone: telefone.trim() || undefined,
        empresa: empresa.trim() || undefined,
        origem: origem.trim() || undefined,
        tags: tags.trim() || undefined,
        sla_horas_atendimento: typeof sla === 'number' ? sla : 24,
        cargo: cargo.trim() || undefined,
        produto_desejado: produto.trim() || undefined,
        data_desejada: dataDesejada || undefined,
        horario_desejado: horarioDesejado || undefined,
      })
      onClose()
      onUpdated()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title={`Editar Lead${lead ? ` — ${lead.nome}` : ''}`}
      onClose={() => { if(!submitting) onClose() }}
      onSubmit={handleSubmit}
      submitLabel={submitting ? 'Salvando…' : 'Salvar'}
    >
      <div className="form-grid">
        <label>Nome*<br/><input className="input" value={nome} onChange={e=>setNome(e.target.value)} /></label>
        <label>Email<br/><input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
        <label>Telefone<br/><input className="input" value={telefone} onChange={e=>setTelefone(e.target.value)} /></label>
        <label>Empresa<br/><input className="input" value={empresa} onChange={e=>setEmpresa(e.target.value)} /></label>
        <label>Origem<br/>
          <input list="origens-edit" className="input" value={origem} onChange={e=>setOrigem(e.target.value)} />
          <datalist id="origens-edit">{origens.map((o,i)=><option key={i} value={o}/>)}</datalist>
        </label>
        <label>Tags<br/><input className="input" value={tags} onChange={e=>setTags(e.target.value)} placeholder="prioridade, vip, ..." /></label>
        <label>SLA (horas)<br/><input className="input" type="number" min={1} value={sla} onChange={e=>setSla(Number(e.target.value) || '')} /></label>

        <label>Cargo<br/><input className="input" value={cargo} onChange={e=>setCargo(e.target.value)} /></label>
        <label>Produto desejado<br/><input className="input" value={produto} onChange={e=>setProduto(e.target.value)} /></label>
        <label>Data desejada<br/><input className="input" type="date" value={dataDesejada} onChange={e=>setDataDesejada(e.target.value)} /></label>
        <label>Horário desejado<br/><input className="input" type="time" value={horarioDesejado} onChange={e=>setHorarioDesejado(e.target.value)} /></label>
      </div>
    </Modal>
  )
}
