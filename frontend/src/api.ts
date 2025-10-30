// src/api.ts
import axios from 'axios'
import type { Lead } from './types'

export const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  headers: { 'Content-Type': 'application/json' },
})

export async function listLeads(params: Record<string, any> = {}): Promise<Lead[]> {
  const res = await API.get('/leads', { params: { page_size: 500, sort: 'atualizado_em', order: 'asc', ...params } })
  const data = res.data?.data ?? res.data
  return Array.isArray(data) ? data : data?.data ?? []
}

export async function createLead(data: Partial<Lead>) {
  const res = await API.post('/leads', data)
  return res.data as Lead
}

export async function forwardLead(
  id: number,
  data: { gestor: string; executivo: string; sla_horas_atendimento?: number }
) {
  const res = await API.post(`/leads/${id}/encaminhar`, data)
  return res.data as Lead
}

export async function attendLead(
  id: number,
  data: { tipo?: string; descricao?: string; responsavel?: string }
) {
  const res = await API.post(`/leads/${id}/atender`, data)
  return res.data as Lead
}

export async function sellLead(
  id: number,
  data: { valor: number; produto?: string; forma_pagamento?: string; status_pagamento?: string; responsavel_fechamento?: string }
) {
  const res = await API.post(`/leads/${id}/vender`, data)
  return res.data as Lead
}

export async function loseLead(
  id: number,
  data: { motivo?: string; observacao?: string }
) {
  const res = await API.post(`/leads/${id}/perder`, data)
  return res.data as Lead
}

export async function seed() {
  const res = await API.post(`/dev/seed`)
  return res.data
}
