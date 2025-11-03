import React, { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { seed } from './api'
import CreateLeadModal from './components/CreateLeadModal'

export default function App() {
  const [q, setQ] = useState('')
  const [openCreate, setOpenCreate] = useState(false)

  function sendSearch() {
    window.dispatchEvent(new CustomEvent('leads:search', { detail: { q } }))
  }
  function refreshLists() {
    window.dispatchEvent(new CustomEvent('leads:refresh'))
  }
  function clearSearch() {
    setQ('')
    window.dispatchEvent(new CustomEvent('leads:search', { detail: { q: '' } }))
  }

  return (
    <div className="wrap">
      <header style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14}}>
        <Link to="/" style={{textDecoration:'none', color:'inherit'}}>
          <h1 style={{margin:0, fontSize:18}}>Acompanhamento de Leads</h1>
        </Link>

        <nav className="tabs" aria-label="Navegação principal">
          <NavLink to="/recebido" className={({isActive})=>isActive?'tab active':'tab'}>Recebido</NavLink>
          <NavLink to="/encaminhado" className={({isActive})=>isActive?'tab active':'tab'}>Encaminhado</NavLink>
          <NavLink to="/atendido" className={({isActive})=>isActive?'tab active':'tab'}>Atendido</NavLink>
          <NavLink to="/vendido" className={({isActive})=>isActive?'tab active':'tab'}>Vendido</NavLink>
          <NavLink to="/perdido" className={({isActive})=>isActive?'tab active':'tab'}>Perdido</NavLink>
          <NavLink to="/relatorio" className={({isActive})=>isActive?'tab active':'tab'}>Relatórios</NavLink>
        </nav>

        <div style={{display:'flex', gap:8}}>
          <button
            className="btn"
            title="Popular base de exemplo"
            onClick={async()=>{ await seed(); refreshLists() }}
          >
            Popular
          </button>
          <button className="btn primary" onClick={()=>setOpenCreate(true)}>+ Criar</button>
        </div>
      </header>

      <div className="toolbar" style={{display:'flex', gap:8, alignItems:'center', marginBottom:12}}>
        <input
          className="input"
          placeholder="Buscar por nome/email/empresa/tags"
          value={q}
          onChange={e=>setQ(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') sendSearch() }}
        />
        <button className="btn" onClick={sendSearch}>Buscar</button>
        {q && <button className="btn ghost" onClick={clearSearch}>Limpar</button>}
      </div>

      <Outlet />

      {/* Modal de criação */}
      <CreateLeadModal
        open={openCreate}
        onClose={()=>setOpenCreate(false)}
        onCreated={refreshLists}
      />
    </div>
  )
}
