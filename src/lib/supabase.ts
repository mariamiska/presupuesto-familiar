import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// En Supabase la API REST cuelga de /rest/v1. Un PostgREST propio (servidor Merida)
// sirve las tablas en la raíz, así que le sacamos ese prefijo.
const esSupabase = /supabase\.(co|in)/.test(supabaseUrl)
export function rutaPostgrest(url: string) {
  return esSupabase ? url : url.replace(/^(https?:\/\/[^/]+)\/rest\/v1\//, '$1/')
}

const traer = (url: RequestInfo | URL, options?: RequestInit) =>
  fetch(rutaPostgrest(String(url)), { ...options, cache: 'no-store' })

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: traer },
})

export function supabaseAdmin() {
  return createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    global: { fetch: traer },
  })
}

export type Persona = {
  id: string
  nombre: string
  color: string
  tipo: 'Persona' | 'Grupo'
  activa: boolean
}

export type Concepto = {
  id: string
  nombre: string
  persona_id: string
  es_fijo: boolean
  cuota_total?: number
  cuota_actual?: number
}

export type Gasto = {
  id: string
  fecha: string
  concepto_id: string
  persona_id: string
  monto: number
  nota?: string
  fuente: 'manual' | 'whatsapp' | 'ocr' | 'email'
  factura_url?: string
  pendiente_confirmacion: boolean
  registrado_por?: string
  created_at: string
  concepto?: Concepto
  persona?: Persona
}

export type Ingreso = {
  id: string
  mes: number
  anio: number
  concepto: string
  persona_id: string
  monto: number
}

export type Presupuesto = {
  id: string
  mes: number
  anio: number
  concepto_id: string
  monto_planificado: number
  notas?: string
}

export type Deuda = {
  id: string
  nombre: string
  tipo: 'prestamo' | 'tarjeta' | 'otra'
  persona_id: string
  capital_inicial?: number
  saldo_actual: number
  tasa_anual?: number
  cuota_mensual?: number
  cuotas_totales?: number
  cuotas_pagadas?: number
  fecha_vencimiento?: string
  activa: boolean
}

export type Tarjeta = {
  id: string
  nombre: string
  banco: string
  persona_id?: string
  limite: number
  deuda_actual: number
  activa: boolean
  personas?: { nombre: string; color: string }
}

// Años que se pueden elegir: el que viene (el plan de pagos ya llega hasta ahí)
// y los tres anteriores.
export const aniosElegibles = (hoy = new Date().getFullYear()) =>
  [hoy + 1, hoy, hoy - 1, hoy - 2]

export const MESES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Setiembre','Octubre','Noviembre','Diciembre'
]

export function mesNumero(nombre: string): number {
  return MESES.indexOf(nombre) + 1
}

export function formatGs(monto: number): string {
  if (monto >= 1_000_000) return `₲ ${(monto / 1_000_000).toFixed(1)}M`
  if (monto >= 1_000) return `₲ ${(monto / 1_000).toFixed(0)}K`
  return '₲ ' + monto.toLocaleString('es-PY', { maximumFractionDigits: 0 })
}

export function formatGsCompleto(monto: number): string {
  return '₲ ' + Math.round(monto).toLocaleString('es-PY', { maximumFractionDigits: 0 })
}
