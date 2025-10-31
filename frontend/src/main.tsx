// src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import App from './App'
import Recebido from './pages/Recebido'
import Encaminhado from './pages/Encaminhado'
import Atendido from './pages/Atendido'
import Vendido from './pages/Vendido'
import Perdido from './pages/Perdido'
import './index.css'

const router = createBrowserRouter([
  { path: '/', element: <App />, children: [
    { index: true, element: <Recebido /> },
    { path: 'recebido', element: <Recebido /> },
    { path: 'encaminhado', element: <Encaminhado /> },
    { path: 'atendido', element: <Atendido /> },
    { path: 'vendido', element: <Vendido /> },
    { path: 'perdido', element: <Perdido /> },
  ]},
])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><RouterProvider router={router} /></React.StrictMode>
)
