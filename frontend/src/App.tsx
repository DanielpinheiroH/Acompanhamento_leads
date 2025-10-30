import React, { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { createLead, seed } from './api'

export default function App() {
  const [q, setQ] = useState('')
  const navigate = useNavigate()

  async function quickNewLead() {
    const nome = window.prompt('Nome do lead:')
    if (!nome) return
    await createLead({ nome, origem: 'Manual', sla_horas_atendimento: 24 })
    // permanece na página atual; o componente da página recarrega sua lista
    window.dispatchEvent(new CustomEvent('leads:refresh'))
  }

  return (
    <div className="wrap">
      <header style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14}}>
        <Link to="/" style={{textDecoration:'none', color:'inherit'}}><h1 style={{margin:0, fontSize:18}}>Acompanhamento de Leads</h1></Link>
        <nav className="tabs">
          <NavLink to="/recebido" className={({isActive})=>isActive?'tab active':'tab'}>Recebido</NavLink>
          <NavLink to="/encaminhado" className={({isActive})=>isActive?'tab active':'tab'}>Encaminhado</NavLink>
          <NavLink to="/atendido" className={({isActive})=>isActive?'tab active':'tab'}>Atendido</NavLink>
          <NavLink to="/vendido" className={({isActive})=>isActive?'tab active':'tab'}>Vendido</NavLink>
          <NavLink to="/perdido" className={({isActive})=>isActive?'tab active':'tab'}>Perdido</NavLink>
        </nav>
        <div style={{display:'flex', gap:8}}>
          <button className="btn" onClick={async()=>{ await seed(); window.dispatchEvent(new CustomEvent('leads:refresh')); }}>Popular</button>
          <button className="btn primary" onClick={quickNewLead}>+ Criar</button>
        </div>
      </header>

      <div className="toolbar">
        <input
          placeholder="Buscar por nome/email/empresa/tags"
          value={q}
          onChange={e=>setQ(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') window.dispatchEvent(new CustomEvent('leads:search', { detail: { q } })) }}
        />
        <button onClick={() => window.dispatchEvent(new CustomEvent('leads:search', { detail: { q } }))}>Buscar</button>
      </div>

      <Outlet />
    </div>
  )
}
