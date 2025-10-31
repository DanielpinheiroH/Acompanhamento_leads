import axios from 'axios'
import type { Etapa, Lead } from './types'

export const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
})

// ===== Tipos =====
export type ListLeadsParams = {
  etapa?: Etapa
  executivo?: string
  gestor?: string
  origem?: string
  q?: string
  page?: number
  page_size?: number
  sort?: 'criado_em'|'atualizado_em'|'encaminhado_em'|'atendido_em'|'vendido_em'
  order?: 'asc'|'desc'
}

export type CreateLeadInput = {
  nome: string
  telefone?: string
  email?: string
  empresa?: string
  origem?: string
  tags?: string
  sla_horas_atendimento?: number
  cargo?: string
  produto_desejado?: string
  data_desejada?: string   // YYYY-MM-DD
  horario_desejado?: string // HH:MM
}

export type UpdateLeadInput = CreateLeadInput // mesmos campos do create

// ===== Calls =====
export async function listLeads(params: ListLeadsParams = {}): Promise<Lead[]> {
  const r = await API.get('/leads', { params })
  return r.data?.data ?? []
}

export async function createLead(data: CreateLeadInput): Promise<Lead> {
  const r = await API.post('/leads', data)
  return r.data
}

export async function updateLead(id: number, data: UpdateLeadInput): Promise<Lead> {
  const r = await API.put(`/leads/${id}`, data)
  return r.data
}

export async function forwardLead(id: number, data: { gestor: string; executivo: string; sla_horas_atendimento?: number }) {
  const r = await API.post(`/leads/${id}/encaminhar`, data)
  return r.data
}

export async function attendLead(id: number, data: { tipo?: string; descricao?: string; responsavel?: string; realizado_em?: string }) {
  const r = await API.post(`/leads/${id}/atender`, data)
  return r.data
}

export async function sellLead(id: number, data: { valor: number; produto?: string; forma_pagamento?: string; status_pagamento?: string; responsavel_fechamento?: string; vendido_em?: string }) {
  const r = await API.post(`/leads/${id}/vender`, data)
  return r.data
}

export async function loseLead(id: number, data: { motivo?: string; observacao?: string }) {
  const r = await API.post(`/leads/${id}/perder`, data)
  return r.data
}

export async function seed() {
  await API.post('/dev/seed', {})
}
