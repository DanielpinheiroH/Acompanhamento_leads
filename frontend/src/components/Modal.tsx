import React from 'react'
export default function Modal({
  open, title, children, onClose, onSubmit, submitLabel='Salvar',
}:{ open:boolean; title:string; children:React.ReactNode; onClose:()=>void; onSubmit:()=>void; submitLabel?:string; }) {
  if (!open) return null
  return (
    <div style={{position:'fixed', inset:0, background:'rgba(0,0,0,.5)', display:'grid', placeItems:'center', zIndex:9999}}>
      <div style={{background:'#1b1b22', border:'1px solid #2a2a33', borderRadius:12, width:'min(520px, 92vw)', padding:16}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
          <h3 style={{margin:0, fontSize:16}}>{title}</h3>
          <button className="btn" onClick={onClose}>Fechar</button>
        </div>
        <div style={{display:'grid', gap:10}}>{children}</div>
        <div style={{display:'flex', justifyContent:'flex-end', gap:8, marginTop:14}}>
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primary" onClick={onSubmit}>{submitLabel}</button>
        </div>
      </div>
    </div>
  )
}
