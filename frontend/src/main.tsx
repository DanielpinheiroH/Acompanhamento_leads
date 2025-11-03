// src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import App from './App'
import Recebido from './pages/Recebido'
import Encaminhado from './pages/Encaminhado'
import Atendido from './pages/Atendido'
import Vendido from './pages/Vendido'
import Perdido from './pages/Perdido'
import Relatorio from './pages/Relatorio' // 👈 NOVO
import './index.css'

function ErrorFallback() {
  return (
    <div style={{ padding: 20 }}>
      <h2 style={{ marginTop: 0 }}>Algo deu errado 😕</h2>
      <p>Tente voltar pelas abas do topo. Se persistir, recarregue a página.</p>
    </div>
  )
}

function NotFound() {
  return (
    <div style={{ padding: 20 }}>
      <h2 style={{ marginTop: 0 }}>404 — Página não encontrada</h2>
      <p>Use a navegação do topo para continuar.</p>
    </div>
  )
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <ErrorFallback />, // 👈 melhora UX em erros
    children: [
      { index: true, element: <Navigate to="/recebido" replace /> }, // / -> /recebido
      { path: 'recebido', element: <Recebido /> },
      { path: 'encaminhado', element: <Encaminhado /> },
      { path: 'atendido', element: <Atendido /> },
      { path: 'vendido', element: <Vendido /> },
      { path: 'perdido', element: <Perdido /> },
      { path: 'relatorio', element: <Relatorio /> }, // 👈 ROTA ADICIONADA
      { path: '*', element: <NotFound /> },          // 👈 404 amigável
    ],
  },
])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)
