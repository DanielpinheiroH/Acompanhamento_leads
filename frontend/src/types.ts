export type Etapa = 'Recebido' | 'Encaminhado' | 'Atendido' | 'Vendido' | 'Perdido'

export interface Lead {
  id: number
  nome: string
  telefone?: string | null
  email?: string | null
  empresa?: string | null
  origem?: string | null
  etapa: Etapa
  gestor?: string | null
  executivo?: string | null
  sla_horas_atendimento?: number | null
  tags?: string | null

  // 👇 novos
  cargo?: string | null
  produto_desejado?: string | null
  data_desejada?: string | null    // YYYY-MM-DD
  horario_desejado?: string | null // HH:MM

  criado_em?: string
  atualizado_em?: string
  encaminhado_em?: string | null
  atendido_em?: string | null
  vendido_em?: string | null
  perdido_em?: string | null
  perdido_motivo?: string | null
  perdido_obs?: string | null
}
