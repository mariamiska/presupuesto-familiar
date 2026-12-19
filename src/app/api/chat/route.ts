import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { supabaseAdmin } from '@/lib/supabase'
import { contextoFinanciero } from '@/lib/contexto-financiero'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

const INSTRUCCIONES = `Sos el asistente del presupuesto de una familia paraguaya (Miska y Augusto, dos hijos).
Respondés en español paraguayo, corto y directo, con los montos en guaraníes con puntos de mil.
Solo usás los datos del resumen que viene abajo. Si algo no está ahí, decís que no lo tenés en vez de inventarlo.
No des consejos genéricos de finanzas: respondé lo que se te pregunta con los números que tenés.`

export async function POST(req: NextRequest) {
  try {
    const { pregunta, historial = [] } = await req.json()
    if (!pregunta?.trim()) return NextResponse.json({ error: 'Falta la pregunta' }, { status: 400 })

    const db = supabaseAdmin()
    const [gastos, ingresos, tarjetas] = await Promise.all([
      db.from('gastos').select('fecha, monto, descripcion, pagado_monto, es_presupuesto, tarjeta_id, personas(nombre), categorias(nombre)').order('fecha'),
      db.from('ingresos').select('mes, anio, monto, descripcion, es_prestamo'),
      db.from('tarjetas').select('nombre, banco, deuda_actual'),
    ])

    // PostgREST devuelve las relaciones como lista; el resumen las espera como objeto.
    const uno = <T,>(r: T | T[] | null) => (Array.isArray(r) ? r[0] ?? null : r)
    const filas = (gastos.data ?? []).map(g => ({
      ...g, personas: uno(g.personas), categorias: uno(g.categorias),
    }))

    const contexto = contextoFinanciero(filas, ingresos.data ?? [], tarjetas.data ?? [])

    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: `${INSTRUCCIONES}\n\n# Resumen de la plata\n${contexto}`,
    })

    // El historial deja preguntar "¿y en marzo?" sin repetir todo el contexto.
    const chat = model.startChat({
      history: (historial as { rol: string; texto: string }[])
        .slice(-10)
        .map(m => ({ role: m.rol === 'yo' ? 'user' : 'model', parts: [{ text: m.texto }] })),
    })
    const res = await chat.sendMessage(pregunta)

    return NextResponse.json({ respuesta: res.response.text() })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error interno' }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'
