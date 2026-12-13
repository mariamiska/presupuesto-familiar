import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  const db = supabaseAdmin()

  // Deudas explícitas de la tabla deudas
  const { data: deudas, error: errDeudas } = await db
    .from('deudas')
    .select('*, personas(nombre, color)')
    .eq('activa', true)
    .order('saldo_actual', { ascending: false })
  if (errDeudas) return NextResponse.json({ error: errDeudas.message }, { status: 500 })

  // Gastos con cuota — traemos todos y agrupamos por concepto_id en JS
  const { data: gastosConCuota, error: errGastos } = await db
    .from('gastos')
    .select('id, concepto_id, persona_id, monto, cuota_actual, cuotas_total, fecha_vencimiento, fecha, conceptos(nombre), personas(nombre, color)')
    .not('cuotas_total', 'is', null)
    .order('fecha', { ascending: false })

  if (errGastos) return NextResponse.json({ error: errGastos.message }, { status: 500 })

  // Tomar el gasto más reciente por concepto_id (ya vienen ordenados por fecha desc)
  const vistos = new Set<string>()
  const gastosDeuda = (gastosConCuota ?? [])
    .filter(g => {
      if (vistos.has(g.concepto_id)) return false
      vistos.add(g.concepto_id)
      return true
    })
    .map(g => ({
      id: `gasto-${g.concepto_id}`,
      nombre: (g.conceptos as unknown as { nombre: string } | null)?.nombre ?? '—',
      tipo: 'prestamo' as const,
      persona_id: g.persona_id,
      personas: g.personas as unknown as { nombre: string; color: string } | null,
      saldo_actual: g.monto * ((g.cuotas_total ?? 0) - (g.cuota_actual ?? 0)),
      cuota_mensual: g.monto,
      cuotas_totales: g.cuotas_total,
      cuotas_pagadas: g.cuota_actual,
      fecha_vencimiento: g.fecha_vencimiento,
      activa: true,
      fuente: 'gasto' as const,
    }))

  // Unir: primero deudas explícitas, luego las derivadas de gastos
  // (excluir gastos cuyo concepto ya tenga una deuda explícita con mismo nombre)
  const nombresDeudas = new Set((deudas ?? []).map(d => d.nombre.toLowerCase()))
  const gastosNoDuplicados = gastosDeuda.filter(g => !nombresDeudas.has(g.nombre.toLowerCase()))

  return NextResponse.json([
    ...(deudas ?? []).map(d => ({ ...d, fuente: 'deuda' })),
    ...gastosNoDuplicados,
  ])
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { persona_nombre, _skip_persona_lookup, _skip_gastos_generacion, ...rest } = body
    const db = supabaseAdmin()

    let persona_id = rest.persona_id
    if (!_skip_persona_lookup) {
      const { data: persona } = await db
        .from('personas')
        .select('id')
        .ilike('nombre', persona_nombre)
        .single()
      if (!persona) return NextResponse.json({ error: `Persona "${persona_nombre}" no encontrada` }, { status: 400 })
      persona_id = persona.id
    }

    const { data, error } = await db
      .from('deudas')
      .insert({ ...rest, persona_id, activa: true })
      .select('*, personas(nombre, color)')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Auto-generar gastos mensuales para las cuotas restantes (solo en creación nueva)
    if (_skip_gastos_generacion) return NextResponse.json(data)
    const cuotaMensual = rest.cuota_mensual ? parseInt(rest.cuota_mensual) : null
    const cuotasTotales = rest.cuotas_totales ? parseInt(rest.cuotas_totales) : null
    const cuotasPagadas = rest.cuotas_pagadas ? parseInt(rest.cuotas_pagadas) : 0
    const cuotasRestantes = cuotasTotales ? cuotasTotales - cuotasPagadas : 0

    if (cuotaMensual && cuotasRestantes > 0) {
      const { data: catDeuda } = await db
        .from('categorias')
        .select('id')
        .ilike('nombre', 'deuda%')
        .limit(1)
        .single()

      // Verificar que no existan ya gastos generados para esta deuda (evita duplicados)
      const { count } = await db
        .from('gastos')
        .select('id', { count: 'exact', head: true })
        .eq('descripcion', data.nombre)
        .like('nota', '[cuota-deuda]%')

      if (catDeuda && (count ?? 0) === 0) {
        const hoy = new Date()
        const gastos = Array.from({ length: cuotasRestantes }, (_, i) => {
          const anio = hoy.getFullYear() + Math.floor((hoy.getMonth() + 1 + i) / 12)
          const mes = ((hoy.getMonth() + i + 1) % 12) + 1
          return {
            fecha: `${anio}-${String(mes).padStart(2, '0')}-01`,
            descripcion: data.nombre,
            categoria_id: catDeuda.id,
            persona_id,
            monto: cuotaMensual,
            nota: `[cuota-deuda] Cuota ${cuotasPagadas + i + 1}/${cuotasTotales}`,
            fuente: 'manual',
            pendiente_confirmacion: false,
            cuota_num: cuotasPagadas + i + 1,
            cuotas_total: cuotasTotales,
          }
        })
        await db.from('gastos').insert(gastos)
      }
    }

    return NextResponse.json(data)
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error interno' }, { status: 500 })
  }
}

// Toca la base en cada request: nunca se prerenderiza en el build.
export const dynamic = 'force-dynamic'
