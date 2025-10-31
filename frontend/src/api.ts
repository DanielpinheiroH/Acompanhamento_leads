// src/api.ts
import axios from "axios"
import type { Etapa, Lead } from "./types"

export const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
  // Se quiser ver os 4xx/5xx no console:
  // validateStatus: () => true,
})

// ===== Tipos de payload =====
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

  autor?: string
}

export type UpdateLeadInput = Partial<CreateLeadInput> & {
  nome?: string // backend exige nome se vier, então mantenha coerente
}

export type ForwardInput = {
  gestor: string
  executivo: string
  sla_horas_atendimento?: number
  autor?: string
}

export type AttendInput = {
  tipo?: string            // WhatsApp|Chamada|Email|Reunião|Outro
  descricao?: string
  responsavel?: string
  realizado_em?: string    // "YYYY-MM-DD HH:MM:SS"
  autor?: string
}

export type SellInput = {
  valor: number
  produto?: string
  forma_pagamento?: string
  status_pagamento?: "pago" | "pendente" | "cancelado"
  responsavel_fechamento?: string
  vendido_em?: string
  autor?: string
}

export type LoseInput = {
  motivo?: string
  observacao?: string
  autor?: string
}

export type ListLeadsParams = {
  etapa?: Etapa
  executivo?: string
  gestor?: string
  origem?: string
  q?: string
  page?: number
  page_size?: number
  sort?: "criado_em" | "atualizado_em" | "encaminhado_em" | "atendido_em" | "vendido_em"
  order?: "asc" | "desc"
}

// ===== Funções =====
export async function createLead(data: CreateLeadInput): Promise<Lead> {
  const r = await API.post<Lead>("/leads", data)
  return r.data
}

export async function updateLead(id: number, data: UpdateLeadInput): Promise<Lead> {
  const r = await API.put<Lead>(`/leads/${id}`, data)
  return r.data
}

export async function forwardLead(id: number, data: ForwardInput): Promise<Lead> {
  const r = await API.post<Lead>(`/leads/${id}/encaminhar`, data)
  return r.data
}

export async function attendLead(id: number, data: AttendInput): Promise<Lead> {
  const r = await API.post<Lead>(`/leads/${id}/atender`, data)
  return r.data
}

export async function sellLead(id: number, data: SellInput): Promise<Lead> {
  const r = await API.post<Lead>(`/leads/${id}/vender`, data)
  return r.data
}

export async function loseLead(id: number, data: LoseInput): Promise<Lead> {
  const r = await API.post<Lead>(`/leads/${id}/perder`, data)
  return r.data
}

export async function listLeads(params: ListLeadsParams = {}): Promise<Lead[]> {
  const r = await API.get<{
    data: Lead[]
    page: number
    page_size: number
    total: number
    total_pages: number
    sort: string
    order: string
  }>("/leads", { params })
  return r.data.data
}

export async function getLead(id: number): Promise<Lead & { interacoes: any[]; venda: any | null }> {
  const r = await API.get(`/leads/${id}`)
  return r.data
}
export async function seed(): Promise<{ ok: boolean }> {
  const r = await API.post<{ ok: boolean }>("/dev/seed");
  return r.data;
}