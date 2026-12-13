import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const db = supabaseAdmin()

    // Cancelar suscripción: eliminar gastos futuros del mismo grupo
    if (body.action === 'cancelar_suscripcion') {
      const { data: gasto } = await db
        .from('gastos')
        .select('suscripcion_id')
        .eq('id', params.id)
        .single()

      if (!gasto?.suscripcion_id) {
        return NextResponse.json({ error: 'Este gasto no pertenece a una suscripción' }, { status: 400 })
      }

      const hoy = new Date()
      const proximoMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 2).padStart(2, '0')}-01`

      await db
        .from('gastos')
        .delete()
        .eq('suscripcion_id', gasto.suscripcion_id)
        .gte('fecha', proximoMes)

      return NextResponse.json({ ok: true })
    }

    // Activar suscripción o fijo en un gasto existente
    if (body.tipo_recurrencia === 'suscripcion' || body.tipo_recurrencia === 'fijo') {
      const { data: gastoActual } = await db
        .from('gastos')
        .select('id, descripcion, categoria_id, persona_id, monto, nota, fuente, fecha, suscripcion_id')
        .eq('id', params.id)
        .single()

      if (!gastoActual) return NextResponse.json({ error: 'Gasto no encontrado' }, { status: 404 })

      if (!gastoActual.suscripcion_id) {
        const anio = new Date(gastoActual.fecha + 'T12:00:00').getFullYear()
        const suscripcion_id = crypto.randomUUID()

        // Vincular gastos pasados del mismo periodo con la misma descripción y persona
        await db
          .from('gastos')
          .update({ suscripcion_id, tipo_recurrencia: body.tipo_recurrencia })
          .eq('descripcion', gastoActual.descripcion)
          .eq('persona_id', gastoActual.persona_id)
          .gte('fecha', `${anio}-01-01`)
          .lte('fecha', `${anio}-12-31`)
          .is('suscripcion_id', null)

        // Crear meses futuros que falten
        const [, mesActual, dia] = gastoActual.fecha.split('-').map(Number)
        const { data: gastosExistentes } = await db
          .from('gastos')
          .select('fecha')
          .eq('suscripcion_id', suscripcion_id)

        const mesesConGasto = new Set(
          (gastosExistentes ?? []).map(g => parseInt(g.fecha.split('-')[1]))
        )

        const gastosFuturos = []
        for (let mes = mesActual + 1; mes <= 12; mes++) {
          if (!mesesConGasto.has(mes)) {
            gastosFuturos.push({
              fecha: `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`,
              descripcion: gastoActual.descripcion,
              categoria_id: gastoActual.categoria_id,
              persona_id: gastoActual.persona_id,
              monto: gastoActual.monto,
              nota: gastoActual.nota ?? '',
              fuente: gastoActual.fuente,
              pendiente_confirmacion: false,
              tipo_recurrencia: body.tipo_recurrencia as 'suscripcion' | 'fijo',
              suscripcion_id,
            })
          }
        }

        if (gastosFuturos.length > 0) {
          await db.from('gastos').insert(gastosFuturos)
        }
      }
    }

    // Actualizar tarjeta para todo el grupo de recurrentes
    if (body.action === 'actualizar_tarjeta') {
      const tarjeta_id = body.tarjeta_id ?? null
      const { data: gastoActual } = await db
        .from('gastos')
        .select('suscripcion_id')
        .eq('id', params.id)
        .single()

      if (gastoActual?.suscripcion_id) {
        await db
          .from('gastos')
          .update({ tarjeta_id })
          .eq('suscripcion_id', gastoActual.suscripcion_id)
      } else {
        await db.from('gastos').update({ tarjeta_id }).eq('id', params.id)
      }
      return NextResponse.json({ ok: true })
    }

    // Marcar/desmarcar como pagado desde la planilla de pagos
    if (typeof body.pagado === 'boolean') {
      const { data: g } = await db.from('gastos').select('monto').eq('id', params.id).single()
      const { data, error } = await db
        .from('gastos')
        .update({
          pagado: body.pagado,
          pagado_monto: body.pagado ? (g?.monto ?? 0) : 0,
          pagado_at: body.pagado ? new Date().toISOString() : null,
        })
        .eq('id', params.id)
        .select('id, pagado, pagado_monto, pagado_at')
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    // Pago parcial: se queda saldado solo si cubre el monto entero
    if (typeof body.pagado_monto === 'number') {
      if (!Number.isFinite(body.pagado_monto) || body.pagado_monto < 0) {
        return NextResponse.json({ error: 'Monto pagado inválido' }, { status: 400 })
      }
      const { data: g } = await db.from('gastos').select('monto').eq('id', params.id).single()
      const puesto = Math.min(Math.round(body.pagado_monto), g?.monto ?? 0)
      const saldado = puesto >= (g?.monto ?? 0) && puesto > 0
      const { data, error } = await db
        .from('gastos')
        .update({ pagado_monto: puesto, pagado: saldado, pagado_at: saldado ? new Date().toISOString() : null })
        .eq('id', params.id)
        .select('id, pagado, pagado_monto, pagado_at')
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    // Editar el monto desde la planilla de pagos
    if (typeof body.monto === 'number') {
      if (!Number.isFinite(body.monto) || body.monto < 0) {
        return NextResponse.json({ error: 'Monto inválido' }, { status: 400 })
      }
      const { data, error } = await db
        .from('gastos')
        .update({ monto: Math.round(body.monto) })
        .eq('id', params.id)
        .select('id, monto')
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    // Actualizar campos permitidos
    const { cuota_actual, cuotas_total, fecha_vencimiento, tipo_recurrencia } = body
    const { data, error } = await db
      .from('gastos')
      .update({ cuota_actual, cuotas_total, fecha_vencimiento, tipo_recurrencia })
      .eq('id', params.id)
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error interno' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const { persona_nombre, descripcion, categoria_id, tarjeta_id, monto, fecha, nota } = body
    const db = supabaseAdmin()

    const { data: persona } = await db
      .from('personas')
      .select('id')
      .ilike('nombre', persona_nombre)
      .single()
    if (!persona) return NextResponse.json({ error: `Persona "${persona_nombre}" no encontrada` }, { status: 400 })

    const { data, error } = await db
      .from('gastos')
      .update({ persona_id: persona.id, descripcion, categoria_id, tarjeta_id: tarjeta_id || null, monto: parseInt(monto), fecha, nota: nota ?? '' })
      .eq('id', params.id)
      .select('*, personas(nombre, color), categorias(nombre, color, icono), tarjetas(id, nombre, banco)')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error interno' }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const db = supabaseAdmin()
  const { error } = await db.from('gastos').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

// Toca la base en cada request: nunca se prerenderiza en el build.
export const dynamic = 'force-dynamic'
