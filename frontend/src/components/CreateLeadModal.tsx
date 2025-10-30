import React, { useEffect, useState } from 'react'
import Modal from './Modal'
import { createLead, API } from '../api'

type Props = {
  open: boolean
  onClose: () => void
  onCreated: () => void // chama depois de criar para recarregar a lista
}

export default function CreateLeadModal({ open, onClose, onCreated }: Props) {
  const [submitting, setSubmitting] = useState(false)

  // campos
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [telefone, setTelefone] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [origem, setOrigem] = useState('')
  const [tags, setTags] = useState('')
  const [sla, setSla] = useState<number | ''>(24)

  // sugestões de origem
  const [origens, setOrigens] = useState<string[]>([])

  useEffect(() => {
    if (!open) return
    // carrega opções pré-existentes como sugestões
    API.get<string[]>('/origens').then(r => setOrigens(r.data ?? [])).catch(() => {})
  }, [open])

  function reset() {
    setNome('')
    setEmail('')
    setTelefone('')
    setEmpresa('')
    setOrigem('')
    setTags('')
    setSla(24)
  }

  async function handleSubmit() {
    if (!nome.trim()) {
      alert('Informe o nome do lead.')
      return
    }
    setSubmitting(true)
    try {
      await createLead({
        nome: nome.trim(),
        email: email.trim() || undefined,
        telefone: telefone.trim() || undefined,
        empresa: empresa.trim() || undefined,
        origem: origem.trim() || undefined,
        tags: tags.trim() || undefined,
        sla_horas_atendimento: typeof sla === 'number' ? sla : 24,
      })
      reset()
      onClose()
      onCreated()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title="+ Criar Lead"
      onClose={() => { if(!submitting){ onClose() } }}
      onSubmit={handleSubmit}
      submitLabel={submitting ? 'Salvando…' : 'Criar'}
    >
      <div className="form-grid">
        <label>Nome*<br/>
          <input className="input" value={nome} onChange={e=>setNome(e.target.value)} placeholder="Ex.: Maria Silva" />
        </label>

        <label>Email<br/>
          <input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="maria@email.com" />
        </label>

        <label>Telefone<br/>
          <input className="input" value={telefone} onChange={e=>setTelefone(e.target.value)} placeholder="(61) 9 9999-9999" />
        </label>

        <label>Empresa<br/>
          <input className="input" value={empresa} onChange={e=>setEmpresa(e.target.value)} placeholder="Nome da empresa (opcional)" />
        </label>

        <label>Origem<br/>
          <input list="origens-list" className="input" value={origem} onChange={e=>setOrigem(e.target.value)} placeholder="Instagram, Site, Indicação..." />
          <datalist id="origens-list">
            {origens.map((o, i) => <option key={i} value={o} />)}
          </datalist>
        </label>

        <label>Tags (separadas por vírgula)<br/>
          <input className="input" value={tags} onChange={e=>setTags(e.target.value)} placeholder="prioridade, vip, ..." />
        </label>

        <label>SLA (horas para atendimento)<br/>
          <input className="input" type="number" min={1} value={sla} onChange={e=>setSla(Number(e.target.value) || '')} />
        </label>
      </div>
    </Modal>
  )
}
